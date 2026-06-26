import { db } from "../../db/index.js";
import { employees } from "../../db/schema/employees.js";
import { hrDocuments } from "../../db/schema/hr-documents.js";
import { eq, and, isNull, asc, sql } from "drizzle-orm";
import { v4 as uuidv4 } from "uuid";
import { AppError } from "../../middleware/error-handler.js";

// ---- Types ----
export interface CreateEmployeeInput {
  employeeCode?: string;
  firstName: string;
  lastName: string;
  email?: string;
  phone?: string;
  address?: string;
  role?: string;
  employmentType?: string;
  status?: string;
  hireDate?: string;
  terminationDate?: string;
  payRate: string;
  payRateType?: string;
  overtimeEligible?: boolean;
  gpsTrackingEnabled?: boolean;
  ssnLastFour?: string;
  emergencyContact?: Record<string, any>;
}

export interface UpdateEmployeeInput extends Partial<CreateEmployeeInput> {}

export interface EmployeeFilters {
  status?: string;
  role?: string;
  employmentType?: string;
  search?: string;
  page?: number;
  limit?: number;
}

export interface CreateHrDocumentInput {
  employeeId: string;
  documentType: string;
  documentName: string;
  description?: string;
  fileName: string;
  fileSize?: string;
  mimeType?: string;
  storagePath: string;
  storageProvider?: string;
  category?: string;
  tags?: string[];
  issueDate?: string;
  expiryDate?: string;
  isVerified?: boolean;
}

// ---- Employee Service ----

export async function createEmployee(companyId: string, input: CreateEmployeeInput, createdBy?: string) {
  const empId = uuidv4();
  await db.insert(employees).values({
    id: empId,
    companyId,
    ...input,
    emergencyContact: input.emergencyContact as any,
    createdBy,
  });
  return getEmployeeById(companyId, empId);
}

export async function getEmployeeById(companyId: string, employeeId: string) {
  const result = await db
    .select()
    .from(employees)
    .where(
      and(
        eq(employees.id, employeeId),
        eq(employees.companyId, companyId),
        isNull(employees.deletedAt)
      )
    )
    .limit(1);
  if (result.length === 0) {
    throw new AppError(404, `Employee with id '${employeeId}' not found`);
  }
  return result[0];
}

export async function listEmployees(companyId: string, filters: EmployeeFilters = {}) {
  const conditions = [
    eq(employees.companyId, companyId),
    isNull(employees.deletedAt),
  ];
  if (filters.status) conditions.push(eq(employees.status, filters.status));
  if (filters.role) conditions.push(eq(employees.role, filters.role));
  if (filters.employmentType) conditions.push(eq(employees.employmentType, filters.employmentType));
  if (filters.search) {
    conditions.push(
      sql`(${employees.firstName} ILIKE ${`%${filters.search}%`} OR ${employees.lastName} ILIKE ${`%${filters.search}%`} OR ${employees.email} ILIKE ${`%${filters.search}%`})`
    );
  }

  const page = filters.page || 1;
  const limit = Math.min(filters.limit || 20, 100);
  const offset = (page - 1) * limit;

  const results = await db
    .select()
    .from(employees)
    .where(and(...conditions))
    .orderBy(asc(employees.lastName))
    .limit(limit)
    .offset(offset);

  const countResult = await db
    .select({ count: sql<number>`count(*)` })
    .from(employees)
    .where(and(...conditions));

  return {
    data: results,
    total: Number(countResult[0]?.count || 0),
    page,
    limit,
    totalPages: Math.ceil(Number(countResult[0]?.count || 0) / limit),
  };
}

export async function updateEmployee(companyId: string, employeeId: string, input: UpdateEmployeeInput) {
  await getEmployeeById(companyId, employeeId);
  await db
    .update(employees)
    .set({ ...input, emergencyContact: (input as any).emergencyContact, updatedAt: new Date() })
    .where(eq(employees.id, employeeId));
  return getEmployeeById(companyId, employeeId);
}

export async function deleteEmployee(companyId: string, employeeId: string) {
  await getEmployeeById(companyId, employeeId);
  await db
    .update(employees)
    .set({ deletedAt: new Date(), status: "terminated" })
    .where(eq(employees.id, employeeId));
}

// ---- HR Document Service ----

export async function createHrDocument(companyId: string, input: CreateHrDocumentInput, uploadedBy: string) {
  const docId = uuidv4();
  await db.insert(hrDocuments).values({
    id: docId,
    companyId,
    employeeId: input.employeeId,
    documentType: input.documentType,
    documentName: input.documentName,
    description: input.description,
    fileName: input.fileName,
    fileSize: input.fileSize as any,
    mimeType: input.mimeType,
    storagePath: input.storagePath,
    storageProvider: input.storageProvider,
    category: input.category,
    tags: (input.tags || []) as any,
    issueDate: input.issueDate as any,
    expiryDate: input.expiryDate as any,
    isVerified: input.isVerified || false,
    uploadedBy,
  });
  return getHrDocumentById(companyId, docId);
}

export async function getHrDocumentById(companyId: string, docId: string) {
  const result = await db
    .select()
    .from(hrDocuments)
    .where(
      and(
        eq(hrDocuments.id, docId),
        eq(hrDocuments.companyId, companyId),
        isNull(hrDocuments.deletedAt)
      )
    )
    .limit(1);
  if (result.length === 0) {
    throw new AppError(404, `HR document with id '${docId}' not found`);
  }
  return result[0];
}

export async function listHrDocumentsByEmployee(companyId: string, employeeId: string) {
  return db
    .select()
    .from(hrDocuments)
    .where(
      and(
        eq(hrDocuments.companyId, companyId),
        eq(hrDocuments.employeeId, employeeId),
        isNull(hrDocuments.deletedAt)
      )
    )
    .orderBy(asc(hrDocuments.createdAt));
}

export async function listHrDocuments(companyId: string, filters: { employeeId?: string; documentType?: string; expired?: boolean } = {}) {
  const conditions = [
    eq(hrDocuments.companyId, companyId),
    isNull(hrDocuments.deletedAt),
  ];
  if (filters.employeeId) conditions.push(eq(hrDocuments.employeeId, filters.employeeId));
  if (filters.documentType) conditions.push(eq(hrDocuments.documentType, filters.documentType));
  if (filters.expired === true) conditions.push(eq(hrDocuments.isExpired, true));

  return db
    .select()
    .from(hrDocuments)
    .where(and(...conditions))
    .orderBy(asc(hrDocuments.expiryDate));
}

export async function updateHrDocument(companyId: string, docId: string, input: Partial<CreateHrDocumentInput>) {
  await getHrDocumentById(companyId, docId);
  await db
    .update(hrDocuments)
    .set({ ...input, updatedAt: new Date() })
    .where(eq(hrDocuments.id, docId));
  return getHrDocumentById(companyId, docId);
}

export async function deleteHrDocument(companyId: string, docId: string) {
  await getHrDocumentById(companyId, docId);
  await db
    .update(hrDocuments)
    .set({ deletedAt: new Date() })
    .where(eq(hrDocuments.id, docId));
}