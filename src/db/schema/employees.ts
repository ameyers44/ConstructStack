import { pgTable, uuid, varchar, text, timestamp, date, boolean, numeric, jsonb } from "drizzle-orm/pg-core";
import { companies } from "./companies.js";

export const employees = pgTable("employees", {
  id: uuid("id").defaultRandom().primaryKey(),
  companyId: uuid("company_id")
    .notNull()
    .references(() => companies.id, { onDelete: "cascade" }),
  employeeCode: varchar("employee_code", { length: 50 }), // employee ID number
  firstName: varchar("first_name", { length: 100 }).notNull(),
  lastName: varchar("last_name", { length: 100 }).notNull(),
  email: varchar("email", { length: 255 }),
  phone: varchar("phone", { length: 20 }),
  address: text("address"),
  
  // Employment
  role: varchar("role", { length: 50 }).notNull().default("employee"), // e.g. "carpenter", "electrician", "laborer", "foreman"
  employmentType: varchar("employment_type", { length: 30 }).default("hourly"), // hourly, salary, subcontractor
  status: varchar("status", { length: 30 }).notNull().default("active"), // active, inactive, terminated
  hireDate: date("hire_date"),
  terminationDate: date("termination_date"),
  
  // Pay
  payRate: numeric("pay_rate", { precision: 10, scale: 2 }).notNull(),
  payRateType: varchar("pay_rate_type", { length: 20 }).default("hourly").notNull(), // hourly, annual, per_diem
  overtimeEligible: boolean("overtime_eligible").default(true).notNull(),
  
  // GPS Tracking settings
  gpsTrackingEnabled: boolean("gps_tracking_enabled").default(true).notNull(),
  
  // HR fields
  ssnLastFour: varchar("ssn_last_four", { length: 4 }),
  emergencyContact: jsonb("emergency_contact"), // { name, phone, relationship }
  
  // Metadata
  createdBy: uuid("created_by"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
  deletedAt: timestamp("deleted_at"), // soft delete
});

export type Employee = typeof employees.$inferSelect;
export type NewEmployee = typeof employees.$inferInsert;