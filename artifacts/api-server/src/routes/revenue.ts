import { Router, type IRouter } from "express";
import { db, bookingsTable, bookingServicesTable } from "@workspace/db";
import { and, gte, lte, eq, sql, inArray } from "drizzle-orm";
import { GetRevenueTimeseriesQueryParams } from "@workspace/api-zod";
import { requireAdmin } from "../lib/adminAuth";

const router: IRouter = Router();

function startOfDay(d: Date): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}
function endOfDay(d: Date): Date {
  const x = new Date(d);
  x.setHours(23, 59, 59, 999);
  return x;
}
function startOfWeek(d: Date): Date {
  const x = startOfDay(d);
  const day = x.getDay();
  const diff = (day + 6) % 7;
  x.setDate(x.getDate() - diff);
  return x;
}
function startOfMonth(d: Date): Date {
  const x = startOfDay(d);
  x.setDate(1);
  return x;
}

async function sumRevenue(from: Date, to: Date): Promise<number> {
  const rows = await db
    .select({
      total: sql<string>`COALESCE(SUM(${bookingsTable.totalPrice}), 0)`,
    })
    .from(bookingsTable)
    .where(
      and(
        eq(bookingsTable.status, "completed"),
        gte(bookingsTable.scheduledAt, from),
        lte(bookingsTable.scheduledAt, to),
      ),
    );
  return Number(rows[0]?.total ?? 0);
}

async function countBookings(from: Date, to: Date, status?: string): Promise<number> {
  const conditions = [gte(bookingsTable.scheduledAt, from), lte(bookingsTable.scheduledAt, to)];
  if (status) conditions.push(eq(bookingsTable.status, status));
  const rows = await db
    .select({ count: sql<string>`COUNT(*)` })
    .from(bookingsTable)
    .where(and(...conditions));
  return Number(rows[0]?.count ?? 0);
}

router.get("/revenue/summary", requireAdmin, async (_req, res) => {
  const now = new Date();
  const today = await sumRevenue(startOfDay(now), endOfDay(now));
  const week = await sumRevenue(startOfWeek(now), endOfDay(now));
  const month = await sumRevenue(startOfMonth(now), endOfDay(now));
  res.json({ today, thisWeek: week, thisMonth: month, currency: "BRL" });
});

router.get("/revenue/timeseries", requireAdmin, async (req, res) => {
  const parsed = GetRevenueTimeseriesQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid query" });
    return;
  }
  const days = parsed.data.days ?? 30;
  const now = new Date();
  const from = startOfDay(new Date(now.getTime() - (days - 1) * 24 * 60 * 60 * 1000));
  const to = endOfDay(now);

  const rows = await db
    .select({
      date: sql<string>`TO_CHAR(${bookingsTable.scheduledAt}, 'YYYY-MM-DD')`,
      total: sql<string>`COALESCE(SUM(${bookingsTable.totalPrice}), 0)`,
      count: sql<string>`COUNT(*)`,
    })
    .from(bookingsTable)
    .where(
      and(
        eq(bookingsTable.status, "completed"),
        gte(bookingsTable.scheduledAt, from),
        lte(bookingsTable.scheduledAt, to),
      ),
    )
    .groupBy(sql`TO_CHAR(${bookingsTable.scheduledAt}, 'YYYY-MM-DD')`);

  const map = new Map(rows.map((r) => [r.date, { total: Number(r.total), bookings: Number(r.count) }]));
  const out: Array<{ date: string; total: number; bookings: number }> = [];
  for (let i = 0; i < days; i++) {
    const d = new Date(from.getTime() + i * 24 * 60 * 60 * 1000);
    const key = d.toISOString().slice(0, 10);
    const v = map.get(key) ?? { total: 0, bookings: 0 };
    out.push({ date: key, total: v.total, bookings: v.bookings });
  }
  res.json(out);
});

router.get("/revenue/by-service", requireAdmin, async (_req, res) => {
  const now = new Date();
  const from = startOfMonth(now);
  const to = endOfDay(now);

  const completedIdRows = await db
    .select({ id: bookingsTable.id })
    .from(bookingsTable)
    .where(
      and(
        eq(bookingsTable.status, "completed"),
        gte(bookingsTable.scheduledAt, from),
        lte(bookingsTable.scheduledAt, to),
      ),
    );
  const ids = completedIdRows.map((r) => r.id);
  if (ids.length === 0) {
    res.json([]);
    return;
  }

  const rows = await db
    .select({
      serviceId: bookingServicesTable.serviceId,
      serviceName: bookingServicesTable.serviceName,
      total: sql<string>`COALESCE(SUM(${bookingServicesTable.servicePrice}), 0)`,
      count: sql<string>`COUNT(*)`,
    })
    .from(bookingServicesTable)
    .where(inArray(bookingServicesTable.bookingId, ids))
    .groupBy(bookingServicesTable.serviceId, bookingServicesTable.serviceName);

  res.json(
    rows.map((r) => ({
      serviceId: r.serviceId,
      serviceName: r.serviceName,
      total: Number(r.total),
      bookings: Number(r.count),
    })),
  );
});

router.get("/dashboard/stats", requireAdmin, async (_req, res) => {
  const now = new Date();
  const todayStart = startOfDay(now);
  const todayEnd = endOfDay(now);
  const monthStart = startOfMonth(now);

  const [allServices, activeServices, bookingsToday, bookingsPending, revenueToday, revenueMonth, upcomingRows] =
    await Promise.all([
      db.select({ count: sql<string>`COUNT(*)` }).from(sql`services`),
      db
        .select({ count: sql<string>`COUNT(*) FILTER (WHERE active = true)` })
        .from(sql`services`),
      countBookings(todayStart, todayEnd),
      db
        .select({ count: sql<string>`COUNT(*)` })
        .from(bookingsTable)
        .where(eq(bookingsTable.status, "pending")),
      sumRevenue(todayStart, todayEnd),
      sumRevenue(monthStart, todayEnd),
      db
        .select()
        .from(bookingsTable)
        .where(gte(bookingsTable.scheduledAt, now))
        .orderBy(bookingsTable.scheduledAt)
        .limit(8),
    ]);

  const upcomingIds = upcomingRows.map((r) => r.id);
  const upcomingServicesMap = new Map<number, Array<typeof bookingServicesTable.$inferSelect>>();
  if (upcomingIds.length > 0) {
    const svcRows = await db
      .select()
      .from(bookingServicesTable)
      .where(inArray(bookingServicesTable.bookingId, upcomingIds));
    for (const s of svcRows) {
      const arr = upcomingServicesMap.get(s.bookingId) ?? [];
      arr.push(s);
      upcomingServicesMap.set(s.bookingId, arr);
    }
  }

  res.json({
    totalServices: Number(allServices[0]?.count ?? 0),
    activeServices: Number(activeServices[0]?.count ?? 0),
    bookingsToday,
    bookingsPending: Number(bookingsPending[0]?.count ?? 0),
    revenueToday,
    revenueMonth,
    upcoming: upcomingRows.map((row) => {
      const services = upcomingServicesMap.get(row.id) ?? [];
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
    }),
  });
});

export default router;
