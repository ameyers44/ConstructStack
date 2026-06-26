import { pgTable, uuid, varchar, text, timestamp, date, numeric, boolean } from "drizzle-orm/pg-core";
import { companies } from "./companies.js";

export const projects = pgTable("projects", {
  id: uuid("id").defaultRandom().primaryKey(),
  companyId: uuid("company_id")
    .notNull()
    .references(() => companies.id, { onDelete: "cascade" }),
  
  // Basic info
  name: varchar("name", { length: 255 }).notNull(),
  projectNumber: varchar("project_number", { length: 50 }), // customer-facing project ID
  description: text("description"),
  status: varchar("status", { length: 30 }).notNull().default("planning"), // planning, active, on-hold, completed, cancelled
  
  // Location
  address: text("address"),
  city: varchar("city", { length: 100 }),
  state: varchar("state", { length: 50 }),
  zipCode: varchar("zip_code", { length: 20 }),
  
  // Client info
  clientName: varchar("client_name", { length: 255 }),
  clientContact: varchar("client_contact", { length: 255 }),
  clientEmail: varchar("client_email", { length: 255 }),
  clientPhone: varchar("client_phone", { length: 20 }),
  
  // Financial
  contractAmount: numeric("contract_amount", { precision: 12, scale: 2 }),
  estimatedCost: numeric("estimated_cost", { precision: 12, scale: 2 }),
  retentionPercent: numeric("retention_percent", { precision: 5, scale: 2 }).default("10.00"),
  
  // Schedule
  startDate: date("start_date"),
  estimatedEndDate: date("estimated_end_date"),
  actualEndDate: date("actual_end_date"),
  
  // Settings
  allowMobileTimeTracking: boolean("allow_mobile_time_tracking").default(true).notNull(),
  requireGpsOnClockIn: boolean("require_gps_on_clock_in").default(true).notNull(),
  
  // Notes
  notes: text("notes"),
  
  // Metadata
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
  deletedAt: timestamp("deleted_at"),
});

// Many-to-many: employees assigned to projects
export const projectAssignments = pgTable("project_assignments", {
  id: uuid("id").defaultRandom().primaryKey(),
  projectId: uuid("project_id")
    .notNull()
    .references(() => projects.id, { onDelete: "cascade" }),
  employeeId: uuid("employee_id")
    .notNull(), // FK to employees — set via raw SQL or after employees table exists
  role: varchar("role", { length: 50 }),
  hourlyRateOverride: numeric("hourly_rate_override", { precision: 10, scale: 2 }),
  assignedAt: timestamp("assigned_at").defaultNow().notNull(),
});

export type Project = typeof projects.$inferSelect;
export type NewProject = typeof projects.$inferInsert;