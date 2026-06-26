import { db } from "../../db/index.js";
import { estimates, estimateLineItems } from "../../db/schema/estimates.js";
import { projects } from "../../db/schema/projects.js";
import { eq, and, isNull, asc, sql } from "drizzle-orm";
import { v4 as uuidv4 } from "uuid";
import { AppError } from "../../middleware/error-handler.js";

// ---- Types ----
export interface CreateEstimateInput {
  estimateNumber: string;
  title: string;
  description?: string;
  type?: string;
  clientName: string;
  clientEmail?: string;
  clientPhone?: string;
  clientAddress?: string;
  projectAddress?: string;
  projectCity?: string;
  projectState?: string;
  projectZipCode?: string;
  subtotal?: string;
  taxPercent?: string;
  taxAmount?: string;
  totalAmount: string;
  markupPercent?: string;
  markupAmount?: string;
  validUntil?: string;
  notes?: string;
  terms?: string;
}

export interface UpdateEstimateInput extends Partial<CreateEstimateInput> {
  status?: string;
  rejectionReason?: string;
}

export interface EstimateFilters {
  status?: string;
  clientName?: string;
  type?: string;
  search?: string;
  page?: number;
  limit?: number;
}

export interface LineItemInput {
  lineNumber?: string;
  description: string;
  costType: string;
  quantity?: string;
  unitType?: string;
  unitCost?: string;
  totalCost: string;
  markupPercent?: string;
  totalPrice: string;
  notes?: string;
  sortOrder?: string;
}

// ---- Service ----

export async function createEstimate(companyId: string, input: CreateEstimateInput, createdBy?: string) {
  const estId = uuidv4();
  await db.insert(estimates).values({
    id: estId,
    companyId,
    ...input,
    createdBy,
  });
  return getEstimateById(companyId, estId);
}

export async function getEstimateById(companyId: string, estimateId: string) {
  const result = await db
    .select()
    .from(estimates)
    .where(
      and(
        eq(estimates.id, estimateId),
        eq(estimates.companyId, companyId),
        isNull(estimates.deletedAt)
      )
    )
    .limit(1);
  if (result.length === 0) {
    throw new AppError(404, `Estimate with id '${estimateId}' not found`);
  }
  return result[0];
}

export async function listEstimates(companyId: string, filters: EstimateFilters = {}) {
  const conditions = [
    eq(estimates.companyId, companyId),
    isNull(estimates.deletedAt),
  ];
  if (filters.status) conditions.push(eq(estimates.status, filters.status));
  if (filters.clientName) conditions.push(eq(estimates.clientName, filters.clientName));
  if (filters.type) conditions.push(eq(estimates.type, filters.type));
  if (filters.search) {
    conditions.push(
      sql`(${estimates.title} ILIKE ${`%${filters.search}%`} OR ${estimates.estimateNumber} ILIKE ${`%${filters.search}%`} OR ${estimates.clientName} ILIKE ${`%${filters.search}%`})`
    );
  }

  const page = filters.page || 1;
  const limit = Math.min(filters.limit || 20, 100);
  const offset = (page - 1) * limit;

  const results = await db
    .select()
    .from(estimates)
    .where(and(...conditions))
    .orderBy(sql`${estimates.createdAt} DESC`)
    .limit(limit)
    .offset(offset);

  const countResult = await db
    .select({ count: sql<number>`count(*)` })
    .from(estimates)
    .where(and(...conditions));

  return {
    data: results,
    total: Number(countResult[0]?.count || 0),
    page,
    limit,
    totalPages: Math.ceil(Number(countResult[0]?.count || 0) / limit),
  };
}

export async function updateEstimate(companyId: string, estimateId: string, input: UpdateEstimateInput) {
  const est = await getEstimateById(companyId, estimateId);

  const updateData: any = { ...input, updatedAt: new Date() };

  // Track status changes with timestamps
  if (input.status === "sent" && !est.sentAt) updateData.sentAt = new Date();
  if (input.status === "accepted" && !est.acceptedAt) updateData.acceptedAt = new Date();
  if (input.status === "rejected" && !est.rejectedAt) {
    updateData.rejectedAt = new Date();
    if (input.rejectionReason) updateData.rejectionReason = input.rejectionReason;
  }

  await db
    .update(estimates)
    .set(updateData)
    .where(eq(estimates.id, estimateId));

  return getEstimateById(companyId, estimateId);
}

export async function deleteEstimate(companyId: string, estimateId: string) {
  await getEstimateById(companyId, estimateId);
  await db
    .update(estimates)
    .set({ deletedAt: new Date() })
    .where(eq(estimates.id, estimateId));
}

// ---- Line Items ----

export async function addLineItem(companyId: string, estimateId: string, input: LineItemInput) {
  await getEstimateById(companyId, estimateId);
  const itemId = uuidv4();
  await db.insert(estimateLineItems).values({
    id: itemId,
    estimateId,
    ...input,
  });
  return getLineItemById(itemId);
}

export async function getLineItemById(lineItemId: string) {
  const result = await db
    .select()
    .from(estimateLineItems)
    .where(eq(estimateLineItems.id, lineItemId))
    .limit(1);
  if (result.length === 0) {
    throw new AppError(404, `Line item with id '${lineItemId}' not found`);
  }
  return result[0];
}

export async function listLineItems(estimateId: string) {
  return db
    .select()
    .from(estimateLineItems)
    .where(eq(estimateLineItems.estimateId, estimateId))
    .orderBy(asc(estimateLineItems.sortOrder));
}

export async function updateLineItem(lineItemId: string, input: Partial<LineItemInput>) {
  await getLineItemById(lineItemId);
  await db
    .update(estimateLineItems)
    .set({ ...input, updatedAt: new Date() } as any)
    .where(eq(estimateLineItems.id, lineItemId));
  return getLineItemById(lineItemId);
}

export async function deleteLineItem(lineItemId: string) {
  await getLineItemById(lineItemId);
  await db
    .delete(estimateLineItems)
    .where(eq(estimateLineItems.id, lineItemId));
}

export async function getEstimateWithLineItems(companyId: string, estimateId: string) {
  const estimate = await getEstimateById(companyId, estimateId);
  const items = await listLineItems(estimateId);
  return { ...estimate, lineItems: items };
}

// ---- Conversion ----

export async function convertEstimateToProject(companyId: string, estimateId: string) {
  const est = await getEstimateById(companyId, estimateId);

  if (est.status !== "accepted") {
    throw new AppError(400, "Only accepted estimates can be converted to projects");
  }
  if (est.convertedToProjectId) {
    throw new AppError(409, "Estimate has already been converted to a project");
  }

  const projectId = uuidv4();
  await db.insert(projects).values({
    id: projectId,
    companyId,
    name: est.title,
    description: est.description,
    status: "planning",
    clientName: est.clientName,
    clientEmail: est.clientEmail,
    clientPhone: est.clientPhone,
    estimatedCost: est.totalAmount,
    notes: `Converted from estimate ${est.estimateNumber}`,
    createdAt: new Date(),
    updatedAt: new Date(),
  });

  await db
    .update(estimates)
    .set({
      convertedToProjectId: projectId,
      status: "converted",
      updatedAt: new Date(),
    })
    .where(eq(estimates.id, estimateId));

  return { projectId, message: "Estimate converted to project successfully" };
}