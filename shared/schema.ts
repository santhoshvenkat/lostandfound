import { sql } from "drizzle-orm";
import { pgTable, text, varchar, decimal, timestamp, boolean, jsonb, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const items = pgTable("items", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  title: text("title").notNull(),
  description: text("description"),
  category: text("category").notNull(),
  type: text("type").notNull(), // 'lost' or 'found'
  imageUrl: text("image_url"),
  imageEmbedding: jsonb("image_embedding").$type<number[]>(),
  aiDescription: text("ai_description"),
  location: jsonb("location").$type<{
    latitude: number;
    longitude: number;
    address: string;
    details?: string;
  }>().notNull(),
  contactName: text("contact_name"),
  contactMethod: text("contact_method").notNull(),
  contactInfo: text("contact_info"),
  status: text("status").notNull().default('active'), // 'active', 'matched', 'resolved'
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const matches = pgTable("matches", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  lostItemId: varchar("lost_item_id").notNull().references(() => items.id),
  foundItemId: varchar("found_item_id").notNull().references(() => items.id),
  confidence: decimal("confidence", { precision: 5, scale: 2 }).notNull(),
  distance: decimal("distance", { precision: 10, scale: 2 }), // in meters
  status: text("status").notNull().default('pending'), // 'pending', 'confirmed', 'rejected'
  confirmedBy: text("confirmed_by"), // which party confirmed
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const notifications = pgTable("notifications", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  itemId: varchar("item_id").notNull().references(() => items.id),
  matchId: varchar("match_id").references(() => matches.id),
  type: text("type").notNull(), // 'match_found', 'match_confirmed', 'item_resolved'
  title: text("title").notNull(),
  message: text("message").notNull(),
  read: boolean("read").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const analytics = pgTable("analytics", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  event: text("event").notNull(),
  data: jsonb("data"),
  timestamp: timestamp("timestamp").defaultNow().notNull(),
});

export const insertItemSchema = createInsertSchema(items).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  imageEmbedding: true,
  aiDescription: true,
  status: true,
});

export const insertMatchSchema = createInsertSchema(matches).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  status: true,
  confirmedBy: true,
});

export const insertNotificationSchema = createInsertSchema(notifications).omit({
  id: true,
  createdAt: true,
  read: true,
});

export const insertAnalyticsSchema = createInsertSchema(analytics).omit({
  id: true,
  timestamp: true,
});

export type Item = typeof items.$inferSelect;
export type InsertItem = z.infer<typeof insertItemSchema>;
export type Match = typeof matches.$inferSelect;
export type InsertMatch = z.infer<typeof insertMatchSchema>;
export type Notification = typeof notifications.$inferSelect;
export type InsertNotification = z.infer<typeof insertNotificationSchema>;
export type Analytics = typeof analytics.$inferSelect;
export type InsertAnalytics = z.infer<typeof insertAnalyticsSchema>;
