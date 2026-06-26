import { pgTable, uuid, varchar, text, timestamp, numeric, jsonb, boolean } from "drizzle-orm/pg-core";
import { companies } from "./companies.js";
import { employees } from "./employees.js";
import { projects } from "./projects.js";
import { jobCostCodes } from "./job-cost-codes.js";

// GPS coordinate snapshot
// Stored as JSON: { lat: number, lng: number, accuracy: number, timestamp: string }
const gpsPoint = jsonb("gps_point");

export const timeEntries = pgTable("time_entries", {
  id: uuid("id").defaultRandom().primaryKey(),
  companyId: uuid("company_id")
    .notNull()
    .references(() => companies.id, { onDelete: "cascade" }),
  employeeId: uuid("employee_id")
    .notNull()
    .references(() => employees.id, { onDelete: "cascade" }),
  projectId: uuid("project_id")
    .notNull()
    .references(() => projects.id, { onDelete: "cascade" }),
  jobCostCodeId: uuid("job_cost_code_id")
    .references(() => jobCostCodes.id, { onDelete: "set null" }), // nullable for admin time
  
  // Time tracking
  clockIn: timestamp("clock_in").notNull(),
  clockOut: timestamp("clock_out"),
  totalHours: numeric("total_hours", { precision: 8, scale: 2 }), // computed on clock-out
  overtimeHours: numeric("overtime_hours", { precision: 8, scale: 2 }).default("0"), // computed overtime
  
  // GPS — clock-in location
  clockInLat: numeric("clock_in_lat", { precision: 10, scale: 7 }),
  clockInLng: numeric("clock_in_lng", { precision: 10, scale: 7 }),
  clockInAccuracy: numeric("clock_in_accuracy", { precision: 6, scale: 2 }),
  
  // GPS — clock-out location
  clockOutLat: numeric("clock_out_lat", { precision: 10, scale: 7 }),
  clockOutLng: numeric("clock_out_lng", { precision: 10, scale: 7 }),
  clockOutAccuracy: numeric("clock_out_accuracy", { precision: 6, scale: 2 }),
  
  // GPS breadcrumbs — array of {lat, lng, accuracy, timestamp} collected every 5 min
  gpsBreadcrumbs: jsonb("gps_breadcrumbs").default("[]"),
  
  // Notes
  note: text("note"),
  
  // Status & approval
  status: varchar("status", { length: 20 }).notNull().default("pending"), // pending, approved, rejected
  approvedBy: uuid("approved_by"),
  approvedAt: timestamp("approved_at"),
  rejectionReason: text("rejection_reason"),
  
  // Payroll integration
  isPaid: boolean("is_paid").default(false).notNull(),
  paidInPayrollId: uuid("paid_in_payroll_id"),
  
  // Metadata
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
  deletedAt: timestamp("deleted_at"),
});

export type TimeEntry = typeof timeEntries.$inferSelect;
export type NewTimeEntry = typeof timeEntries.$inferInsert;