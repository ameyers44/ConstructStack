import { pgTable, uuid, varchar, text, timestamp, date, numeric, boolean, jsonb } from "drizzle-orm/pg-core";
import { companies } from "./companies.js";
import { projects } from "./projects.js";

// Invoices — supports both AIA (G702/G703) and standard AR invoices
export const invoices = pgTable("invoices", {
  id: uuid("id").defaultRandom().primaryKey(),
  companyId: uuid("company_id")
    .notNull()
    .references(() => companies.id, { onDelete: "cascade" }),
  projectId: uuid("project_id")
    .notNull()
    .references(() => projects.id, { onDelete: "cascade" }),
  
  // Invoice identity
  invoiceNumber: varchar("invoice_number", { length: 100 }).notNull(),
  invoiceType: varchar("invoice_type", { length: 20 }).notNull().default("standard"), // "aia" or "standard"
  
  // Parties
  billToName: varchar("bill_to_name", { length: 255 }).notNull(),
  billToAddress: text("bill_to_address"),
  billToEmail: varchar("bill_to_email", { length: 255 }),
  
  // Dates
  invoiceDate: date("invoice_date").notNull(),
  dueDate: date("due_date").notNull(),
  
  // Financial summary
  subtotal: numeric("subtotal", { precision: 12, scale: 2 }).notNull().default("0"),
  taxAmount: numeric("tax_amount", { precision: 12, scale: 2 }).default("0"),
  totalAmount: numeric("total_amount", { precision: 12, scale: 2 }).notNull(),
  amountPaid: numeric("amount_paid", { precision: 12, scale: 2 }).default("0"),
  balanceDue: numeric("balance_due", { precision: 12, scale: 2 }).notNull(),
  
  // Status
  status: varchar("status", { length: 30 }).notNull().default("draft"), // draft, sent, approved, paid, overdue, cancelled
  
  // AIA-specific fields
  aiaApplicationNumber: numeric("aia_application_number", { precision: 5, scale: 0 }), // 1st, 2nd, etc.
  aiaContractSum: numeric("aia_contract_sum", { precision: 12, scale: 2 }),
  aiaPreviousCompleted: numeric("aia_previous_completed", { precision: 12, scale: 2 }),
  aiaThisPeriod: numeric("aia_this_period", { precision: 12, scale: 2 }),
  aiaTotalCompleted: numeric("aia_total_completed", { precision: 12, scale: 2 }),
  aiaRetentionPercent: numeric("aia_retention_percent", { precision: 5, scale: 2 }),
  aiaRetentionAmount: numeric("aia_retention_amount", { precision: 12, scale: 2 }),
  aiaNetDue: numeric("aia_net_due", { precision: 12, scale: 2 }),
  
  // Notes
  notes: text("notes"),
  terms: text("terms"),
  
  // Integration
  stripePaymentIntentId: varchar("stripe_payment_intent_id", { length: 255 }),
  
  // Metadata
  sentAt: timestamp("sent_at"),
  paidAt: timestamp("paid_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
  deletedAt: timestamp("deleted_at"),
});

// Invoice line items — schedule of values for AIA or line items for standard
export const invoiceLineItems = pgTable("invoice_line_items", {
  id: uuid("id").defaultRandom().primaryKey(),
  invoiceId: uuid("invoice_id")
    .notNull()
    .references(() => invoices.id, { onDelete: "cascade" }),
  jobCostCodeId: uuid("job_cost_code_id"), // link cost codes to invoices
  
  lineNumber: numeric("line_number", { precision: 5, scale: 0 }),
  description: text("description").notNull(),
  
  // Standard invoice fields
  quantity: numeric("quantity", { precision: 10, scale: 2 }),
  unitPrice: numeric("unit_price", { precision: 12, scale: 2 }),
  amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
  
  // AIA-specific fields
  aiaScheduledValue: numeric("aia_scheduled_value", { precision: 12, scale: 2 }),
  aiaPreviousWorkCompleted: numeric("aia_previous_work_completed", { precision: 12, scale: 2 }),
  aiaWorkCompletedThisPeriod: numeric("aia_work_completed_this_period", { precision: 12, scale: 2 }),
  aiaMaterialsStored: numeric("aia_materials_stored", { precision: 12, scale: 2 }),
  aiaTotalCompletedToDate: numeric("aia_total_completed_to_date", { precision: 12, scale: 2 }),
  aiaBalanceToFinish: numeric("aia_balance_to_finish", { precision: 12, scale: 2 }),
  
  // Sort order
  sortOrder: numeric("sort_order", { precision: 5, scale: 0 }).default("0"),
});

export type Invoice = typeof invoices.$inferSelect;
export type NewInvoice = typeof invoices.$inferInsert;
export type InvoiceLineItem = typeof invoiceLineItems.$inferSelect;