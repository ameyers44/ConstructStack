import { pgTable, uuid, varchar, text, timestamp, date, boolean, jsonb, numeric } from "drizzle-orm/pg-core";
import { companies } from "./companies.js";
import { employees } from "./employees.js";

// HR Documents — W-4s, I-9s, contracts, certifications, etc.
export const hrDocuments = pgTable("hr_documents", {
  id: uuid("id").defaultRandom().primaryKey(),
  companyId: uuid("company_id")
    .notNull()
    .references(() => companies.id, { onDelete: "cascade" }),
  employeeId: uuid("employee_id")
    .notNull()
    .references(() => employees.id, { onDelete: "cascade" }),
  
  // Document identity
  documentType: varchar("document_type", { length: 50 }).notNull(), // w4, i9, contract, certification, license, tax_doc, other
  documentName: varchar("document_name", { length: 255 }).notNull(),
  description: text("description"),
  
  // File reference
  fileName: varchar("file_name", { length: 255 }).notNull(),
  fileSize: numeric("file_size", { precision: 10, scale: 0 }), // bytes
  mimeType: varchar("mime_type", { length: 100 }),
  storagePath: text("storage_path").notNull(), // S3 key or local path
  storageProvider: varchar("storage_provider", { length: 50 }).default("local").notNull(), // local, s3, gcs
  
  // Metadata / classification
  category: varchar("category", { length: 100 }), // optional grouping
  tags: jsonb("tags").default("[]"), // tag array for searchability
  
  // Expiry tracking
  issueDate: date("issue_date"),
  expiryDate: date("expiry_date"),
  isExpired: boolean("is_expired").default(false),
  
  // Status
  isVerified: boolean("is_verified").default(false).notNull(),
  verifiedBy: uuid("verified_by"),
  verifiedAt: timestamp("verified_at"),
  
  // Version tracking
  version: numeric("version", { precision: 5, scale: 0 }).default("1").notNull(),
  previousVersionId: uuid("previous_version_id"),
  
  // Metadata
  uploadedBy: uuid("uploaded_by").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
  deletedAt: timestamp("deleted_at"),
});

export type HrDocument = typeof hrDocuments.$inferSelect;
export type NewHrDocument = typeof hrDocuments.$inferInsert;