import { boolean, pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const settings = pgTable("settings", {
  id: serial("id").primaryKey(),
  theme: text("theme").notNull().default("system"),
  defaultModel: text("default_model").notNull().default("gpt-5.4"),
  fontSize: text("font_size").notNull().default("medium"),
  streamingEnabled: boolean("streaming_enabled").notNull().default(true),
  soundEnabled: boolean("sound_enabled").notNull().default(false),
  systemPrompt: text("system_prompt"),
  showTokenCount: boolean("show_token_count").notNull().default(true),
  showFollowUpSuggestions: boolean("show_follow_up_suggestions").notNull().default(true),
  sendOnEnter: boolean("send_on_enter").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const insertSettingsSchema = createInsertSchema(settings).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type Settings = typeof settings.$inferSelect;
export type InsertSettings = z.infer<typeof insertSettingsSchema>;
