import { db } from "../../db/index.js";
import { jobCostCodes } from "../../db/schema/job-cost-codes.js";
import { eq, and, isNull, asc } from "drizzle-orm";
import { v4 as uuidv4 } from "uuid";
import { AppError } from "../../middleware/error-handler.js";

// ---- Types ----
export interface CreateCostCodeInput {
  code: string;
  name: string;
  description?: string;
  costType: string;
  isBillable?: boolean;
  budgetAmount?: string;
  budgetHours?: string;
  parentCodeId?: string;
  sortOrder?: string;
}

export interface UpdateCostCodeInput extends Partial<CreateCostCodeInput> {}

// ---- Service ----

export async function createCostCode(
  companyId: string,
  projectId: string,
  input: CreateCostCodeInput
) {
  // Check for duplicate code within project
  const existing = await db
    .select()
    .from(jobCostCodes)
    .where(
      and(
        eq(jobCostCodes.projectId, projectId),
        eq(jobCostCodes.code, input.code),
        isNull(jobCostCodes.deletedAt)
      )
    )
    .limit(1);

  if (existing.length > 0) {
    throw new AppError(409, `Cost code '${input.code}' already exists in this project`);
  }

  const ccId = uuidv4();

  await db.insert(jobCostCodes).values({
    id: ccId,
    companyId,
    projectId,
    ...input,
  });

  return getCostCodeById(companyId, ccId);
}

export async function getCostCodeById(companyId: string, costCodeId: string) {
  const result = await db
    .select()
    .from(jobCostCodes)
    .where(
      and(
        eq(jobCostCodes.id, costCodeId),
        eq(jobCostCodes.companyId, companyId),
        isNull(jobCostCodes.deletedAt)
      )
    )
    .limit(1);

  if (result.length === 0) {
    throw new AppError(404, `Cost code with id '${costCodeId}' not found`);
  }

  return result[0];
}

export async function listCostCodesByProject(companyId: string, projectId: string) {
  const results = await db
    .select()
    .from(jobCostCodes)
    .where(
      and(
        eq(jobCostCodes.projectId, projectId),
        eq(jobCostCodes.companyId, companyId),
        isNull(jobCostCodes.deletedAt),
        eq(jobCostCodes.isActive, true)
      )
    )
    .orderBy(asc(jobCostCodes.sortOrder));

  return results;
}

export async function updateCostCode(
  companyId: string,
  costCodeId: string,
  input: UpdateCostCodeInput
) {
  // Verify exists
  await getCostCodeById(companyId, costCodeId);

  await db
    .update(jobCostCodes)
    .set({ ...input, updatedAt: new Date() })
    .where(eq(jobCostCodes.id, costCodeId));

  return getCostCodeById(companyId, costCodeId);
}

export async function deleteCostCode(companyId: string, costCodeId: string) {
  // Verify exists
  await getCostCodeById(companyId, costCodeId);

  await db
    .update(jobCostCodes)
    .set({ deletedAt: new Date(), isActive: false })
    .where(eq(jobCostCodes.id, costCodeId));
}