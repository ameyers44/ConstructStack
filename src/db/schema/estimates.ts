import { pgTable, uuid, varchar, text, timestamp, date, numeric, boolean, jsonb } from "drizzle-orm/pg-core";
import { companies } from "./companies.js";
import { projects } from "./projects.js";

// Estimates / Bids — proposals sent to clients
export const estimates = pgTable("estimates", {
  id: uuid("id").defaultRandom().primaryKey(),
  companyId: uuid("company_id")
    .notNull()
    .references(() => companies.id, { onDelete: "cascade" }),
  projectId: uuid("project_id")
    .references(() => projects.id, { onDelete: "set null" }), // linked after conversion
  
  // Identity
  estimateNumber: varchar("estimate_number", { length: 100 }).notNull(),
  title: varchar("title", { length: 255 }).notNull(),
  description: text("description"),
  type: varchar("type", { length: 30 }).notNull().default("bid"), // "estimate", "bid", "proposal", "quote"
  
  // Client
  clientName: varchar("client_name", { length: 255 }).notNull(),
  clientEmail: varchar("client_email", { length: 255 }),
  clientPhone: varchar("client_phone", { length: 20 }),
  clientAddress: text("client_address"),
  
  // Project location
  projectAddress: text("project_address"),
  projectCity: varchar("project_city", { length: 100 }),
  projectState: varchar("project_state", { length: 50 }),
  projectZipCode: varchar("project_zip_code", { length: 20 }),
  
  // Financial
  subtotal: numeric("subtotal", { precision: 12, scale: 2 }).notNull().default("0"),
  taxPercent: numeric("tax_percent", { precision: 5, scale: 2 }).default("0"),
  taxAmount: numeric("tax_amount", { precision: 12, scale: 2 }).default("0"),
  totalAmount: numeric("total_amount", { precision: 12, scale: 2 }).notNull(),
  markupPercent: numeric("markup_percent", { precision: 5, scale: 2 }).default("0"),
  markupAmount: numeric("markup_amount", { precision: 12, scale: 2 }).default("0"),
  
  // Schedule
  validUntil: date("valid_until"),
  
  // Status
  status: varchar("status", { length: 30 }).notNull().default("draft"), // draft, sent, accepted, rejected, converted
  sentAt: timestamp("sent_at"),
  acceptedAt: timestamp("accepted_at"),
  rejectedAt: timestamp("rejected_at"),
  rejectionReason: text("rejection_reason"),
  
  // Conversion — when estimate becomes a project
  convertedToProjectId: uuid("converted_to_project_id"),
  
  // Notes
  notes: text("notes"),
  terms: text("terms"),
  
  // Metadata
  createdBy: uuid("created_by"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
  deletedAt: timestamp("deleted_at"),
});

// Estimate line items — the cost breakdown
export const estimateLineItems = pgTable("estimate_line_items", {
  id: uuid("id").defaultRandom().primaryKey(),
  estimateId: uuid("estimate_id")
    .notNull()
    .references(() => estimates.id, { onDelete: "cascade" }),
  
  lineNumber: numeric("line_number", { precision: 5, scale: 0 }),
  description: text("description").notNull(),
  
  // Cost breakdown
  costType: varchar("cost_type", { length: 50 }).notNull(), // labor, material, equipment, subcontract, other
  quantity: numeric("quantity", { precision: 10, scale: 2 }),
  unitType: varchar("unit_type", { length: 50 }), // hr, ea, sqft, lf, etc.
  unitCost: numeric("unit_cost", { precision: 12, scale: 2 }),
  totalCost: numeric("total_cost", { precision: 12, scale: 2 }).notNull(),
  markupPercent: numeric("markup_percent", { precision: 5, scale: 2 }),
  totalPrice: numeric("total_price", { precision: 12, scale: 2 }).notNull(),
  
  // Notes
  notes: text("notes"),
  sortOrder: numeric("sort_order", { precision: 5, scale: 0 }).default("0"),
});

export type Estimate = typeof estimates.$inferSelect;
export type NewEstimate = typeof estimates.$inferInsert;
export type EstimateLineItem = typeof estimateLineItems.$inferSelect;