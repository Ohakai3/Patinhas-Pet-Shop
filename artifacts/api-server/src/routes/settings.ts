import { Router, type IRouter } from "express";
import { db, settingsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { UpdateSettingsBody } from "@workspace/api-zod";
import { requireAdmin } from "../lib/adminAuth";

const router: IRouter = Router();

async function ensureSettings() {
  const [existing] = await db.select().from(settingsTable).limit(1);
  if (existing) return existing;
  const [created] = await db
    .insert(settingsTable)
    .values({ whatsappNumber: "", shopName: "Patinhas Petshop", address: null })
    .returning();
  return created;
}

router.get("/settings", async (_req, res) => {
  const s = await ensureSettings();
  res.json({
    whatsappNumber: s.whatsappNumber,
    shopName: s.shopName,
    address: s.address,
  });
});

router.put("/settings", requireAdmin, async (req, res) => {
  const parse = UpdateSettingsBody.safeParse(req.body);
  if (!parse.success) {
    res.status(400).json({ error: "Invalid body", issues: parse.error.flatten() });
    return;
  }
  const current = await ensureSettings();
  const [row] = await db
    .update(settingsTable)
    .set({
      whatsappNumber: parse.data.whatsappNumber,
      shopName: parse.data.shopName,
      address: parse.data.address ?? null,
    })
    .where(eq(settingsTable.id, current.id))
    .returning();
  res.json({
    whatsappNumber: row.whatsappNumber,
    shopName: row.shopName,
    address: row.address,
  });
});

export default router;
