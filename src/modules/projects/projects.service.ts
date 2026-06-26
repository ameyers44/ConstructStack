import { db } from "../../db/index.js";
import { projects, projectAssignments } from "../../db/schema/projects.js";
import { jobCostCodes } from "../../db/schema/job-cost-codes.js";
import { eq, and, isNull, asc, gte, lte, sql } from "drizzle-orm";
import { v4 as uuidv4 } from "uuid";
import { AppError } from "../../middleware/error-handler.js";

// ---- Types ----
export interface CreateProjectInput {
  name: string;
  projectNumber?: string;
  description?: string;
  status?: string;
  address?: string;
  city?: string;
  state?: string;
  zipCode?: string;
  clientName?: string;
  clientContact?: string;
  clientEmail?: string;
  clientPhone?: string;
  contractAmount?: string;
  estimatedCost?: string;
  retentionPercent?: string;
  startDate?: string;
  estimatedEndDate?: string;
  notes?: string;
}

export interface UpdateProjectInput extends Partial<CreateProjectInput> {}

export interface ProjectFilters {
  status?: string;
  startDate?: string;
  endDate?: string;
  search?: string;
  page?: number;
  limit?: number;
}

// ---- Service ----

export async function createProject(companyId: string, input: CreateProjectInput) {
  const projectId = uuidv4();

  await db.insert(projects).values({
    id: projectId,
    companyId,
    ...input,
  });

  return getProjectById(companyId, projectId);
}

export async function getProjectById(companyId: string, projectId: string) {
  const result = await db
    .select()
    .from(projects)
    .where(
      and(
        eq(projects.id, projectId),
        eq(projects.companyId, companyId),
        isNull(projects.deletedAt)
      )
    )
    .limit(1);

  if (result.length === 0) {
    throw new AppError(404, `Project with id '${projectId}' not found`);
  }

  return result[0];
}

export async function listProjects(companyId: string, filters: ProjectFilters = {}) {
  const conditions = [
    eq(projects.companyId, companyId),
    isNull(projects.deletedAt),
  ];

  if (filters.status) {
    conditions.push(eq(projects.status, filters.status));
  }
  if (filters.startDate) {
    conditions.push(gte(projects.startDate, filters.startDate));
  }
  if (filters.endDate) {
    conditions.push(lte(projects.startDate, filters.endDate));
  }
  if (filters.search) {
    conditions.push(
      sql`(${projects.name} ILIKE ${`%${filters.search}%`} OR ${projects.projectNumber} ILIKE ${`%${filters.search}%`} OR ${projects.clientName} ILIKE ${`%${filters.search}%`})`
    );
  }

  const page = filters.page || 1;
  const limit = Math.min(filters.limit || 20, 100);
  const offset = (page - 1) * limit;

  const results = await db
    .select()
    .from(projects)
    .where(and(...conditions))
    .orderBy(asc(projects.name))
    .limit(limit)
    .offset(offset);

  const countResult = await db
    .select({ count: sql<number>`count(*)` })
    .from(projects)
    .where(and(...conditions));

  const total = Number(countResult[0]?.count || 0);

  return {
    data: results,
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  };
}

export async function updateProject(
  companyId: string,
  projectId: string,
  input: UpdateProjectInput
) {
  // Verify exists
  await getProjectById(companyId, projectId);

  await db
    .update(projects)
    .set({ ...input, updatedAt: new Date() })
    .where(eq(projects.id, projectId));

  return getProjectById(companyId, projectId);
}

export async function deleteProject(companyId: string, projectId: string) {
  // Verify exists
  await getProjectById(companyId, projectId);

  await db
    .update(projects)
    .set({ deletedAt: new Date() })
    .where(eq(projects.id, projectId));
}

export async function getProjectWithCostCodes(companyId: string, projectId: string) {
  const project = await getProjectById(companyId, projectId);

  const costCodes = await db
    .select()
    .from(jobCostCodes)
    .where(
      and(
        eq(jobCostCodes.projectId, projectId),
        eq(jobCostCodes.companyId, companyId),
        isNull(jobCostCodes.deletedAt)
      )
    )
    .orderBy(asc(jobCostCodes.sortOrder));

  // Compute budget summary
  const budgetSummary = {
    totalBudgetAmount: costCodes.reduce(
      (sum, cc) => sum + (cc.budgetAmount ? Number(cc.budgetAmount) : 0),
      0
    ),
    totalBudgetHours: costCodes.reduce(
      (sum, cc) => sum + (cc.budgetHours ? Number(cc.budgetHours) : 0),
      0
    ),
    costCodeCount: costCodes.length,
  };

  return {
    ...project,
    costCodes,
    budgetSummary,
  };
}