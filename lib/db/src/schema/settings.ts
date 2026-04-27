import { pgTable, serial, text } from "drizzle-orm/pg-core";

export const settingsTable = pgTable("settings", {
  id: serial("id").primaryKey(),
  whatsappNumber: text("whatsapp_number").notNull().default(""),
  shopName: text("shop_name").notNull().default("Patinhas Petshop"),
  address: text("address"),
});
