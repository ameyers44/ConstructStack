import { db } from "../../db/index.js";
import { projects } from "../../db/schema/projects.js";
import { jobCostCodes } from "../../db/schema/job-cost-codes.js";
import { timeEntries } from "../../db/schema/time-entries.js";
import { employees } from "../../db/schema/employees.js";
import { companies } from "../../db/schema/companies.js";
import { invoices } from "../../db/schema/invoices.js";
import { eq, and, isNull, sql, sum } from "drizzle-orm";
import { AppError } from "../../middleware/error-handler.js";

// ---- Helper ----
function toNumber(val: string | null | undefined): number {
  return val ? Number(val) || 0 : 0;
}

// ---- Types ----
export interface CostTypeSummary {
  costType: string;
  budgetAmount: number;
  actualLaborCost: number;
  actualHours: number;
  variance: number;
  percentUsed: number;
}

export interface ProjectCostSummary {
  projectId: string;
  projectName: string;
  projectNumber: string | null;
  status: string;
  contractAmount: number;
  budgetTotal: number;
  actualLaborCost: number;
  actualHours: number;
  totalInvoiced: number;
  costTypeBreakdown: CostTypeSummary[];
  variance: number;
  percentComplete: number;
}

export interface CostCodeBreakdown {
  costCodeId: string;
  code: string;
  name: string;
  costType: string;
  budgetAmount: number;
  budgetHours: number;
  actualLaborCost: number;
  actualHours: number;
  variance: number;
  percentUsed: number;
}

export interface EmployeeCostSummary {
  employeeId: string;
  employeeName: string;
  role: string;
  payRate: string;
  totalHours: number;
  laborCost: number;
  burdenedCost: number;
  projectCount: number;
}

export interface WipReport {
  projectId: string;
  projectName: string;
  contractAmount: number;
  totalCosts: number;
  totalBilled: number;
  percentComplete: number;
  earnedRevenue: number;
  overUnderBilled: number;
  budgetRemaining: number;
  estimatedProfit: number;
  profitMargin: number;
}

// ─── Cost Summary by Project ───
export async function getProjectCostSummary(companyId: string) {
  // Get active projects
  const projectList = await db
    .select()
    .from(projects)
    .where(
      and(eq(projects.companyId, companyId), isNull(projects.deletedAt))
    );

  // Get company for burden multiplier
  const compResult = await db
    .select()
    .from(companies)
    .where(eq(companies.id, companyId))
    .limit(1);

  const burdenMultiplier = toNumber(compResult[0]?.laborBurdenMultiplier || "1.25");

  const summaries: ProjectCostSummary[] = [];

  for (const proj of projectList) {
    // Get cost codes and budget
    const costCodes = await db
      .select()
      .from(jobCostCodes)
      .where(
        and(
          eq(jobCostCodes.projectId, proj.id),
          eq(jobCostCodes.companyId, companyId),
          isNull(jobCostCodes.deletedAt),
          eq(jobCostCodes.isActive, true)
        )
      );

    // Get approved time entries
    const entries = await db
      .select()
      .from(timeEntries)
      .where(
        and(
          eq(timeEntries.projectId, proj.id),
          eq(timeEntries.companyId, companyId),
          eq(timeEntries.status, "approved"),
          isNull(timeEntries.deletedAt)
        )
      );

    // Get employee pay rates for cost computation
    const empIds = [...new Set(entries.map(e => e.employeeId))];
    const empList = empIds.length > 0
      ? await db
          .select()
          .from(employees)
          .where(and(eq(employees.companyId, companyId), isNull(employees.deletedAt)))
      : [];
    const empMap = new Map(empList.map(e => [e.id, e]));

    // Compute labor costs
    let totalActualLaborCost = 0;
    let totalActualHours = 0;

    const costTypeMap = new Map<string, { budget: number; labor: number; hours: number }>();

    for (const cc of costCodes) {
      const ct = cc.costType;
      if (!costTypeMap.has(ct)) {
        costTypeMap.set(ct, { budget: 0, labor: 0, hours: 0 });
      }
      costTypeMap.get(ct)!.budget += toNumber(cc.budgetAmount);
    }

    for (const entry of entries) {
      const hours = toNumber(entry.totalHours);
      totalActualHours += hours;
      const emp = empMap.get(entry.employeeId);
      const payRate = emp ? toNumber(emp.payRate) : 0;
      const laborCost = hours * payRate;
      totalActualLaborCost += laborCost;

      // Map to cost code type
      if (entry.jobCostCodeId) {
        const cc = costCodes.find(c => c.id === entry.jobCostCodeId);
        if (cc && costTypeMap.has(cc.costType)) {
          costTypeMap.get(cc.costType)!.labor += laborCost;
          costTypeMap.get(cc.costType)!.hours += hours;
        }
      }
    }

    // Invoiced amounts
    const invoiceResults = await db
      .select({ total: sql<number>`COALESCE(SUM(${invoices.totalAmount}), 0)` })
      .from(invoices)
      .where(
        and(
          eq(invoices.projectId, proj.id),
          eq(invoices.companyId, companyId),
          isNull(invoices.deletedAt)
        )
      );

    const totalInvoiced = invoiceResults[0]?.total || 0;

    // Budget total
    const budgetTotal = costCodes.reduce((s, cc) => s + toNumber(cc.budgetAmount), 0);

    // Build cost type breakdown
    const costTypeBreakdown: CostTypeSummary[] = [];
    for (const [costType, data] of costTypeMap) {
      costTypeBreakdown.push({
        costType,
        budgetAmount: data.budget,
        actualLaborCost: Math.round(data.labor * 100) / 100,
        actualHours: Math.round(data.hours * 100) / 100,
        variance: Math.round((data.budget - data.labor) * 100) / 100,
        percentUsed: data.budget > 0 ? Math.round((data.labor / data.budget) * 10000) / 100 : 0,
      });
    }

    summaries.push({
      projectId: proj.id,
      projectName: proj.name,
      projectNumber: proj.projectNumber,
      status: proj.status,
      contractAmount: toNumber(proj.contractAmount),
      budgetTotal,
      actualLaborCost: Math.round(totalActualLaborCost * 100) / 100,
      actualHours: Math.round(totalActualHours * 100) / 100,
      totalInvoiced,
      costTypeBreakdown,
      variance: Math.round((budgetTotal - totalActualLaborCost) * 100) / 100,
      percentComplete:
        budgetTotal > 0
          ? Math.round((totalActualLaborCost / budgetTotal) * 10000) / 100
          : 0,
    });
  }

  return summaries;
}

// ─── Cost Code Breakdown by Project ───
export async function getCostCodeBreakdown(companyId: string, projectId: string) {
  // Verify project
  const projResult = await db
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

  if (projResult.length === 0) {
    throw new AppError(404, "Project not found");
  }

  const costCodes = await db
    .select()
    .from(jobCostCodes)
    .where(
      and(
        eq(jobCostCodes.projectId, projectId),
        eq(jobCostCodes.companyId, companyId),
        isNull(jobCostCodes.deletedAt)
      )
    );

  const entries = await db
    .select()
    .from(timeEntries)
    .where(
      and(
        eq(timeEntries.projectId, projectId),
        eq(timeEntries.companyId, companyId),
        eq(timeEntries.status, "approved"),
        isNull(timeEntries.deletedAt)
      )
    );

  // Employee map for pay rates
  const empIds = [...new Set(entries.map(e => e.employeeId))];
  const empList = empIds.length > 0
    ? await db
        .select()
        .from(employees)
        .where(and(eq(employees.companyId, companyId)))
    : [];
  const empMap = new Map(empList.map(e => [e.id, e]));

  const breakdown: CostCodeBreakdown[] = [];

  for (const cc of costCodes) {
    const ccEntries = entries.filter(e => e.jobCostCodeId === cc.id);

    let actualHours = 0;
    let actualLaborCost = 0;

    for (const entry of ccEntries) {
      const hours = toNumber(entry.totalHours);
      actualHours += hours;
      const emp = empMap.get(entry.employeeId);
      const payRate = emp ? toNumber(emp.payRate) : 0;
      actualLaborCost += hours * payRate;
    }

    const budgetAmt = toNumber(cc.budgetAmount);

    breakdown.push({
      costCodeId: cc.id,
      code: cc.code,
      name: cc.name,
      costType: cc.costType,
      budgetAmount: budgetAmt,
      budgetHours: toNumber(cc.budgetHours),
      actualLaborCost: Math.round(actualLaborCost * 100) / 100,
      actualHours: Math.round(actualHours * 100) / 100,
      variance: Math.round((budgetAmt - actualLaborCost) * 100) / 100,
      percentUsed: budgetAmt > 0 ? Math.round((actualLaborCost / budgetAmt) * 10000) / 100 : 0,
    });
  }

  return breakdown;
}

// ─── Employee Cost Summary ───
export async function getEmployeeCostSummary(companyId: string) {
  const empList = await db
    .select()
    .from(employees)
    .where(
      and(eq(employees.companyId, companyId), isNull(employees.deletedAt))
    );

  // Get company burden
  const compResult = await db
    .select()
    .from(companies)
    .where(eq(companies.id, companyId))
    .limit(1);
  const burdenMultiplier = toNumber(compResult[0]?.laborBurdenMultiplier || "1.25");

  const summaries: EmployeeCostSummary[] = [];

  for (const emp of empList) {
    const empEntries = await db
      .select()
      .from(timeEntries)
      .where(
        and(
          eq(timeEntries.employeeId, emp.id),
          eq(timeEntries.companyId, companyId),
          eq(timeEntries.status, "approved"),
          isNull(timeEntries.deletedAt)
        )
      );

    // Count distinct projects
    const projectIds = new Set(empEntries.map(e => e.projectId));

    const totalHours = empEntries.reduce((s, e) => s + toNumber(e.totalHours), 0);
    const payRate = toNumber(emp.payRate);
    const laborCost = Math.round(totalHours * payRate * 100) / 100;
    const burdenedCost = Math.round(laborCost * burdenMultiplier * 100) / 100;

    summaries.push({
      employeeId: emp.id,
      employeeName: `${emp.firstName} ${emp.lastName}`,
      role: emp.role,
      payRate: emp.payRate,
      totalHours: Math.round(totalHours * 100) / 100,
      laborCost,
      burdenedCost,
      projectCount: projectIds.size,
    });
  }

  // Sort by highest labor cost
  summaries.sort((a, b) => b.laborCost - a.laborCost);

  return summaries;
}

// ─── WIP (Work in Progress) Reports ───
export async function getWipReport(companyId: string) {
  const projectList = await db
    .select()
    .from(projects)
    .where(
      and(
        eq(projects.companyId, companyId),
        isNull(projects.deletedAt)
      )
    );

  // Get company for burden
  const compResult = await db
    .select()
    .from(companies)
    .where(eq(companies.id, companyId))
    .limit(1);
  const burdenMultiplier = toNumber(compResult[0]?.laborBurdenMultiplier || "1.25");

  const reports: WipReport[] = [];

  for (const proj of projectList) {
    // Approved time entries
    const entries = await db
      .select()
      .from(timeEntries)
      .where(
        and(
          eq(timeEntries.projectId, proj.id),
          eq(timeEntries.companyId, companyId),
          eq(timeEntries.status, "approved"),
          isNull(timeEntries.deletedAt)
        )
      );

    // Employee pay rates
    const empIds = [...new Set(entries.map(e => e.employeeId))];
    const empList = empIds.length > 0
      ? await db.select().from(employees).where(and(eq(employees.companyId, companyId)))
      : [];
    const empMap = new Map(empList.map(e => [e.id, e]));

    // Compute total labor cost
    let totalLaborCost = 0;
    for (const entry of entries) {
      const hours = toNumber(entry.totalHours);
      const emp = empMap.get(entry.employeeId);
      const payRate = emp ? toNumber(emp.payRate) : 0;
      totalLaborCost += hours * payRate;
    }
    // Apply burden
    const totalCosts = Math.round(totalLaborCost * burdenMultiplier * 100) / 100;

    // Total billed
    const invoiceResult = await db
      .select({ total: sql<number>`COALESCE(SUM(${invoices.totalAmount}), 0)` })
      .from(invoices)
      .where(
        and(
          eq(invoices.projectId, proj.id),
          eq(invoices.companyId, companyId),
          isNull(invoices.deletedAt)
        )
      );
    const totalBilled = invoiceResult[0]?.total || 0;

    const contractAmount = toNumber(proj.contractAmount);
    const percentComplete = contractAmount > 0
      ? Math.round((totalBilled / contractAmount) * 10000) / 100
      : 0;
    const earnedRevenue = Math.round(contractAmount * (percentComplete / 100) * 100) / 100;
    const overUnderBilled = Math.round((totalBilled - earnedRevenue) * 100) / 100;

    // Budget from cost codes
    const costCodes = await db
      .select()
      .from(jobCostCodes)
      .where(
        and(eq(jobCostCodes.projectId, proj.id), isNull(jobCostCodes.deletedAt))
      );
    const budgetTotal = costCodes.reduce((s, cc) => s + toNumber(cc.budgetAmount), 0);
    const budgetRemaining = Math.round((budgetTotal - totalCosts) * 100) / 100;
    const estimatedProfit = Math.round((contractAmount - totalCosts) * 100) / 100;
    const profitMargin = contractAmount > 0
      ? Math.round((estimatedProfit / contractAmount) * 10000) / 100
      : 0;

    reports.push({
      projectId: proj.id,
      projectName: proj.name,
      contractAmount,
      totalCosts,
      totalBilled,
      percentComplete,
      earnedRevenue,
      overUnderBilled,
      budgetRemaining,
      estimatedProfit,
      profitMargin,
    });
  }

  return reports;
}