import { db } from "../../db/index.js";
import { invoices, invoiceLineItems } from "../../db/schema/invoices.js";
import { eq, and, isNull, asc, gte, lte, sql } from "drizzle-orm";
import { v4 as uuidv4 } from "uuid";
import { AppError } from "../../middleware/error-handler.js";

// ---- Types ----
export interface CreateInvoiceInput {
  projectId: string;
  invoiceNumber: string;
  invoiceType?: string;
  billToName: string;
  billToAddress?: string;
  billToEmail?: string;
  invoiceDate: string;
  dueDate: string;
  subtotal?: string;
  taxAmount?: string;
  totalAmount: string;
  amountPaid?: string;
  balanceDue: string;
  // AIA fields
  aiaApplicationNumber?: string;
  aiaContractSum?: string;
  aiaPreviousCompleted?: string;
  aiaThisPeriod?: string;
  aiaTotalCompleted?: string;
  aiaRetentionPercent?: string;
  aiaRetentionAmount?: string;
  aiaNetDue?: string;
  notes?: string;
  terms?: string;
}

export interface UpdateInvoiceInput extends Partial<CreateInvoiceInput> {
  status?: string;
}

export interface InvoiceFilters {
  status?: string;
  projectId?: string;
  invoiceType?: string;
  startDate?: string;
  endDate?: string;
  search?: string;
  page?: number;
  limit?: number;
}

export interface LineItemInput {
  jobCostCodeId?: string;
  lineNumber?: string;
  description: string;
  quantity?: string;
  unitPrice?: string;
  amount: string;
  // AIA line item fields
  aiaScheduledValue?: string;
  aiaPreviousWorkCompleted?: string;
  aiaWorkCompletedThisPeriod?: string;
  aiaMaterialsStored?: string;
  aiaTotalCompletedToDate?: string;
  aiaBalanceToFinish?: string;
  sortOrder?: string;
}

// ---- Service ----

export async function createInvoice(companyId: string, input: CreateInvoiceInput) {
  const invId = uuidv4();
  await db.insert(invoices).values({
    id: invId,
    companyId,
    ...input,
  });
  return getInvoiceById(companyId, invId);
}

export async function getInvoiceById(companyId: string, invoiceId: string) {
  const result = await db
    .select()
    .from(invoices)
    .where(
      and(
        eq(invoices.id, invoiceId),
        eq(invoices.companyId, companyId),
        isNull(invoices.deletedAt)
      )
    )
    .limit(1);
  if (result.length === 0) {
    throw new AppError(404, `Invoice with id '${invoiceId}' not found`);
  }
  return result[0];
}

export async function listInvoices(companyId: string, filters: InvoiceFilters = {}) {
  const conditions = [
    eq(invoices.companyId, companyId),
    isNull(invoices.deletedAt),
  ];
  if (filters.status) conditions.push(eq(invoices.status, filters.status));
  if (filters.projectId) conditions.push(eq(invoices.projectId, filters.projectId));
  if (filters.invoiceType) conditions.push(eq(invoices.invoiceType, filters.invoiceType));
  if (filters.startDate) conditions.push(gte(invoices.invoiceDate, filters.startDate));
  if (filters.endDate) conditions.push(lte(invoices.invoiceDate, filters.endDate));
  if (filters.search) {
    conditions.push(
      sql`(${invoices.invoiceNumber} ILIKE ${`%${filters.search}%`} OR ${invoices.billToName} ILIKE ${`%${filters.search}%`})`
    );
  }

  const page = filters.page || 1;
  const limit = Math.min(filters.limit || 20, 100);
  const offset = (page - 1) * limit;

  const results = await db
    .select()
    .from(invoices)
    .where(and(...conditions))
    .orderBy(sql`${invoices.invoiceDate} DESC`)
    .limit(limit)
    .offset(offset);

  const countResult = await db
    .select({ count: sql<number>`count(*)` })
    .from(invoices)
    .where(and(...conditions));

  return {
    data: results,
    total: Number(countResult[0]?.count || 0),
    page,
    limit,
    totalPages: Math.ceil(Number(countResult[0]?.count || 0) / limit),
  };
}

export async function updateInvoice(companyId: string, invoiceId: string, input: UpdateInvoiceInput) {
  const inv = await getInvoiceById(companyId, invoiceId);

  const updateData: any = { ...input, updatedAt: new Date() };

  // Track status changes with timestamps
  if (input.status === "sent" && !inv.sentAt) updateData.sentAt = new Date();
  if (input.status === "paid" && !inv.paidAt) {
    updateData.paidAt = new Date();
    updateData.amountPaid = input.amountPaid || inv.totalAmount;
    updateData.balanceDue = "0";
  }

  await db
    .update(invoices)
    .set(updateData)
    .where(eq(invoices.id, invoiceId));

  return getInvoiceById(companyId, invoiceId);
}

export async function deleteInvoice(companyId: string, invoiceId: string) {
  await getInvoiceById(companyId, invoiceId);
  await db
    .update(invoices)
    .set({ deletedAt: new Date() })
    .where(eq(invoices.id, invoiceId));
}

// ---- Invoice Line Items ----

export async function addLineItem(companyId: string, invoiceId: string, input: LineItemInput) {
  await getInvoiceById(companyId, invoiceId);
  const itemId = uuidv4();
  await db.insert(invoiceLineItems).values({
    id: itemId,
    invoiceId,
    ...input,
  });
  return getLineItemById(itemId);
}

export async function getLineItemById(lineItemId: string) {
  const result = await db
    .select()
    .from(invoiceLineItems)
    .where(eq(invoiceLineItems.id, lineItemId))
    .limit(1);
  if (result.length === 0) {
    throw new AppError(404, `Line item with id '${lineItemId}' not found`);
  }
  return result[0];
}

export async function listLineItems(invoiceId: string) {
  return db
    .select()
    .from(invoiceLineItems)
    .where(eq(invoiceLineItems.invoiceId, invoiceId))
    .orderBy(asc(invoiceLineItems.sortOrder));
}

export async function updateLineItem(lineItemId: string, input: Partial<LineItemInput>) {
  await getLineItemById(lineItemId);
  await db
    .update(invoiceLineItems)
    .set({ ...input } as any)
    .where(eq(invoiceLineItems.id, lineItemId));
  return getLineItemById(lineItemId);
}

export async function deleteLineItem(lineItemId: string) {
  await getLineItemById(lineItemId);
  await db
    .delete(invoiceLineItems)
    .where(eq(invoiceLineItems.id, lineItemId));
}

export async function getInvoiceWithLineItems(companyId: string, invoiceId: string) {
  const invoice = await getInvoiceById(companyId, invoiceId);
  const items = await listLineItems(invoiceId);
  return { ...invoice, lineItems: items };
}