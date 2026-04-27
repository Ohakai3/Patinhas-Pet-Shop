import { Router, type IRouter } from "express";
import { db, bookingsTable, bookingServicesTable, servicesTable, settingsTable } from "@workspace/db";
import { eq, desc, inArray } from "drizzle-orm";
import {
  CreateBookingBody,
  UpdateBookingStatusBody,
  ListBookingsQueryParams,
  GetBookingParams,
  UpdateBookingStatusParams,
  DeleteBookingParams,
} from "@workspace/api-zod";
import { requireAdmin } from "../lib/adminAuth";

const router: IRouter = Router();

type BookingRow = typeof bookingsTable.$inferSelect;
type BookingServiceRow = typeof bookingServicesTable.$inferSelect;

function serializeBooking(row: BookingRow, services: BookingServiceRow[]) {
  return {
    id: row.id,
    customerName: row.customerName,
    customerPhone: row.customerPhone,
    petName: row.petName,
    petType: row.petType,
    notes: row.notes,
    services: services.map((s) => ({
      serviceId: s.serviceId,
      serviceName: s.serviceName,
      servicePrice: Number(s.servicePrice),
    })),
    totalPrice: Number(row.totalPrice),
    scheduledAt: row.scheduledAt.toISOString(),
    status: row.status,
    createdAt: row.createdAt.toISOString(),
  };
}

async function loadServicesForBookings(bookingIds: number[]): Promise<Map<number, BookingServiceRow[]>> {
  const map = new Map<number, BookingServiceRow[]>();
  if (bookingIds.length === 0) return map;
  const rows = await db
    .select()
    .from(bookingServicesTable)
    .where(inArray(bookingServicesTable.bookingId, bookingIds));
  for (const r of rows) {
    const arr = map.get(r.bookingId) ?? [];
    arr.push(r);
    map.set(r.bookingId, arr);
  }
  return map;
}

function buildWhatsappUrl(shopNumber: string, booking: ReturnType<typeof serializeBooking>) {
  const digits = (shopNumber || "").replace(/\D/g, "");
  const date = new Date(booking.scheduledAt);
  const dateStr = date.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
  const fmt = (v: number) =>
    new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(v);
  const lines = [
    "Ola! Novo agendamento na Patinhas:",
    `Cliente: ${booking.customerName}`,
    `Telefone: ${booking.customerPhone}`,
    `Pet: ${booking.petName} (${booking.petType})`,
    `Servicos:`,
    ...booking.services.map((s) => `- ${s.serviceName} (${fmt(s.servicePrice)})`),
    `Total: ${fmt(booking.totalPrice)}`,
    `Data: ${dateStr}`,
  ];
  if (booking.notes) lines.push(`Obs: ${booking.notes}`);
  const text = encodeURIComponent(lines.join("\n"));
  if (!digits) {
    return `https://wa.me/?text=${text}`;
  }
  return `https://wa.me/${digits}?text=${text}`;
}

router.get("/bookings", requireAdmin, async (req, res) => {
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

  const servicesByBooking = await loadServicesForBookings(rows.map((r) => r.id));
  res.json(rows.map((r) => serializeBooking(r, servicesByBooking.get(r.id) ?? [])));
});

router.post("/bookings", async (req, res) => {
  const parse = CreateBookingBody.safeParse(req.body);
  if (!parse.success) {
    res.status(400).json({ error: "Invalid body", issues: parse.error.flatten() });
    return;
  }
  const data = parse.data;

  const services = await db
    .select()
    .from(servicesTable)
    .where(inArray(servicesTable.id, data.serviceIds));

  if (services.length !== data.serviceIds.length) {
    res.status(400).json({ error: "One or more services not found" });
    return;
  }

  const totalPrice = services.reduce((sum, s) => sum + Number(s.price), 0);

  const created = await db.transaction(async (tx) => {
    const [row] = await tx
      .insert(bookingsTable)
      .values({
        customerName: data.customerName,
        customerPhone: data.customerPhone,
        petName: data.petName,
        petType: data.petType,
        notes: data.notes ?? null,
        totalPrice: totalPrice.toFixed(2),
        scheduledAt: new Date(data.scheduledAt),
        status: "pending",
      })
      .returning();

    const serviceRows = await tx
      .insert(bookingServicesTable)
      .values(
        services.map((s) => ({
          bookingId: row.id,
          serviceId: s.id,
          serviceName: s.name,
          servicePrice: s.price,
        })),
      )
      .returning();

    return { row, serviceRows };
  });

  const booking = serializeBooking(created.row, created.serviceRows);

  const [settings] = await db.select().from(settingsTable).limit(1);
  const whatsappNumber = settings?.whatsappNumber ?? "";
  const whatsappUrl = buildWhatsappUrl(whatsappNumber, booking);

  res.status(201).json({ booking, whatsappUrl });
});

router.get("/bookings/:id", requireAdmin, async (req, res) => {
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
  const services = await db
    .select()
    .from(bookingServicesTable)
    .where(eq(bookingServicesTable.bookingId, row.id));
  res.json(serializeBooking(row, services));
});

router.patch("/bookings/:id", requireAdmin, async (req, res) => {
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
  const services = await db
    .select()
    .from(bookingServicesTable)
    .where(eq(bookingServicesTable.bookingId, row.id));
  res.json(serializeBooking(row, services));
});

router.delete("/bookings/:id", requireAdmin, async (req, res) => {
  const params = DeleteBookingParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  await db.delete(bookingsTable).where(eq(bookingsTable.id, params.data.id));
  res.status(204).end();
});

export default router;
