import { Router, type IRouter } from "express";
import { db, servicesTable } from "@workspace/db";
import { eq, desc } from "drizzle-orm";
import {
  CreateServiceBody,
  UpdateServiceBody,
  GetServiceParams,
  UpdateServiceParams,
  DeleteServiceParams,
} from "@workspace/api-zod";
import { requireAdmin } from "../lib/adminAuth";

const router: IRouter = Router();

function serializeService(row: typeof servicesTable.$inferSelect) {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    price: Number(row.price),
    durationMinutes: row.durationMinutes,
    imageUrl: row.imageUrl,
    active: row.active,
    createdAt: row.createdAt.toISOString(),
  };
}

router.get("/services", async (_req, res) => {
  const rows = await db.select().from(servicesTable).orderBy(desc(servicesTable.createdAt));
  res.json(rows.map(serializeService));
});

router.post("/services", requireAdmin, async (req, res) => {
  const parse = CreateServiceBody.safeParse(req.body);
  if (!parse.success) {
    res.status(400).json({ error: "Invalid body", issues: parse.error.flatten() });
    return;
  }
  const data = parse.data;
  const [row] = await db
    .insert(servicesTable)
    .values({
      name: data.name,
      description: data.description ?? null,
      price: data.price.toString(),
      durationMinutes: data.durationMinutes,
      imageUrl: data.imageUrl ?? null,
      active: data.active ?? true,
    })
    .returning();
  res.status(201).json(serializeService(row));
});

router.get("/services/:id", async (req, res) => {
  const params = GetServiceParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  const [row] = await db.select().from(servicesTable).where(eq(servicesTable.id, params.data.id));
  if (!row) {
    res.status(404).json({ error: "Service not found" });
    return;
  }
  res.json(serializeService(row));
});

router.patch("/services/:id", requireAdmin, async (req, res) => {
  const params = UpdateServiceParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  const parse = UpdateServiceBody.safeParse(req.body);
  if (!parse.success) {
    res.status(400).json({ error: "Invalid body", issues: parse.error.flatten() });
    return;
  }
  const data = parse.data;
  const update: Record<string, unknown> = {};
  if (data.name !== undefined) update.name = data.name;
  if (data.description !== undefined) update.description = data.description;
  if (data.price !== undefined) update.price = data.price.toString();
  if (data.durationMinutes !== undefined) update.durationMinutes = data.durationMinutes;
  if (data.imageUrl !== undefined) update.imageUrl = data.imageUrl;
  if (data.active !== undefined) update.active = data.active;

  const [row] = await db
    .update(servicesTable)
    .set(update)
    .where(eq(servicesTable.id, params.data.id))
    .returning();
  if (!row) {
    res.status(404).json({ error: "Service not found" });
    return;
  }
  res.json(serializeService(row));
});

router.delete("/services/:id", requireAdmin, async (req, res) => {
  const params = DeleteServiceParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  await db.delete(servicesTable).where(eq(servicesTable.id, params.data.id));
  res.status(204).end();
});

export default router;
