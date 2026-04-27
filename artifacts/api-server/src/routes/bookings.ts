import { Router, type IRouter } from "express";
import { db, bookingsTable, servicesTable, settingsTable } from "@workspace/db";
import { eq, desc } from "drizzle-orm";
import {
  CreateBookingBody,
  UpdateBookingStatusBody,
  ListBookingsQueryParams,
  GetBookingParams,
  UpdateBookingStatusParams,
  DeleteBookingParams,
} from "@workspace/api-zod";

const router: IRouter = Router();

function serializeBooking(row: typeof bookingsTable.$inferSelect) {
  return {
    id: row.id,
    customerName: row.customerName,
    customerPhone: row.customerPhone,
    petName: row.petName,
    petType: row.petType,
    notes: row.notes,
    serviceId: row.serviceId,
    serviceName: row.serviceName,
    servicePrice: Number(row.servicePrice),
    scheduledAt: row.scheduledAt.toISOString(),
    status: row.status,
    createdAt: row.createdAt.toISOString(),
  };
}

function buildWhatsappUrl(shopNumber: string, booking: ReturnType<typeof serializeBooking>) {
  const digits = (shopNumber || "").replace(/\D/g, "");
  const date = new Date(booking.scheduledAt);
  const dateStr = date.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
  const priceStr = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(
    booking.servicePrice,
  );
  const lines = [
    "Ola! Novo agendamento na Patinhas:",
    `Cliente: ${booking.customerName}`,
    `Telefone: ${booking.customerPhone}`,
    `Pet: ${booking.petName} (${booking.petType})`,
    `Servico: ${booking.serviceName}`,
    `Valor: ${priceStr}`,
    `Data: ${dateStr}`,
  ];
  if (booking.notes) lines.push(`Obs: ${booking.notes}`);
  const text = encodeURIComponent(lines.join("\n"));
  if (!digits) {
    return `https://wa.me/?text=${text}`;
  }
  return `https://wa.me/${digits}?text=${text}`;
}

router.get("/bookings", async (req, res) => {
  const parsed = ListBookingsQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid query" });
    return;
  }
  const { status } = parsed.data;
  const rows = status
    ? await db
        .select()
        .from(bookingsTable)
        .where(eq(bookingsTable.status, status))
        .orderBy(desc(bookingsTable.scheduledAt))
    : await db.select().from(bookingsTable).orderBy(desc(bookingsTable.scheduledAt));
  res.json(rows.map(serializeBooking));
});

router.post("/bookings", async (req, res) => {
  const parse = CreateBookingBody.safeParse(req.body);
  if (!parse.success) {
    res.status(400).json({ error: "Invalid body", issues: parse.error.flatten() });
    return;
  }
  const data = parse.data;

  const [service] = await db.select().from(servicesTable).where(eq(servicesTable.id, data.serviceId));
  if (!service) {
    res.status(400).json({ error: "Service not found" });
    return;
  }

  const [row] = await db
    .insert(bookingsTable)
    .values({
      customerName: data.customerName,
      customerPhone: data.customerPhone,
      petName: data.petName,
      petType: data.petType,
      notes: data.notes ?? null,
      serviceId: service.id,
      serviceName: service.name,
      servicePrice: service.price,
      scheduledAt: new Date(data.scheduledAt),
      status: "pending",
    })
    .returning();

  const booking = serializeBooking(row);

  const [settings] = await db.select().from(settingsTable).limit(1);
  const whatsappNumber = settings?.whatsappNumber ?? "";
  const whatsappUrl = buildWhatsappUrl(whatsappNumber, booking);

  res.status(201).json({ booking, whatsappUrl });
});

router.get("/bookings/:id", async (req, res) => {
  const params = GetBookingParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  const [row] = await db.select().from(bookingsTable).where(eq(bookingsTable.id, params.data.id));
  if (!row) {
    res.status(404).json({ error: "Booking not found" });
    return;
  }
  res.json(serializeBooking(row));
});

router.patch("/bookings/:id", async (req, res) => {
  const params = UpdateBookingStatusParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  const parse = UpdateBookingStatusBody.safeParse(req.body);
  if (!parse.success) {
    res.status(400).json({ error: "Invalid body" });
    return;
  }
  const [row] = await db
    .update(bookingsTable)
    .set({ status: parse.data.status })
    .where(eq(bookingsTable.id, params.data.id))
    .returning();
  if (!row) {
    res.status(404).json({ error: "Booking not found" });
    return;
  }
  res.json(serializeBooking(row));
});

router.delete("/bookings/:id", async (req, res) => {
  const params = DeleteBookingParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  await db.delete(bookingsTable).where(eq(bookingsTable.id, params.data.id));
  res.status(204).end();
});

export default router;
