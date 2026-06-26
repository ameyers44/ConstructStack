import { pgTable, uuid, varchar, text, timestamp, numeric, boolean } from "drizzle-orm/pg-core";
import { companies } from "./companies.js";
import { projects } from "./projects.js";

// Job cost codes — the core of job costing. Each project has cost codes
// that time entries and expenses are charged against.
export const jobCostCodes = pgTable("job_cost_codes", {
  id: uuid("id").defaultRandom().primaryKey(),
  companyId: uuid("company_id")
    .notNull()
    .references(() => companies.id, { onDelete: "cascade" }),
  projectId: uuid("project_id")
    .notNull()
    .references(() => projects.id, { onDelete: "cascade" }),
  
  code: varchar("code", { length: 50 }).notNull(), // e.g. "01-100", "02-210"
  name: varchar("name", { length: 255 }).notNull(), // e.g. "Site Preparation", "Foundation"
  description: text("description"),
  
  // Cost code classification
  costType: varchar("cost_type", { length: 50 }).notNull(), // labor, material, equipment, subcontract, other
  isBillable: boolean("is_billable").default(true).notNull(),
  
  // Budget tracking
  budgetAmount: numeric("budget_amount", { precision: 12, scale: 2 }),
  budgetHours: numeric("budget_hours", { precision: 10, scale: 2 }),
  
  // Parent/child for hierarchical cost codes
  parentCodeId: uuid("parent_code_id"),
  
  // Sorting
  sortOrder: numeric("sort_order", { precision: 5, scale: 0 }).default("0"),
  
  // Metadata
  isActive: boolean("is_active").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
  deletedAt: timestamp("deleted_at"),
});

export type JobCostCode = typeof jobCostCodes.$inferSelect;
export type NewJobCostCode = typeof jobCostCodes.$inferInsert;