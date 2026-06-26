import { db } from "../../db/index.js";
import { timeEntries } from "../../db/schema/time-entries.js";
import { employees } from "../../db/schema/employees.js";
import { companies } from "../../db/schema/companies.js";
import { projects } from "../../db/schema/projects.js";
import { and, eq, gte, lte, isNull, sql } from "drizzle-orm";
import { v4 as uuidv4 } from "uuid";
import { AppError } from "../../middleware/error-handler.js";

// ---- Types ----

export interface PayrollPeriod {
  startDate: string;
  endDate: string;
}

export interface EmployeePayrollSummary {
  employeeId: string;
  employeeName: string;
  employeeCode: string | null;
  role: string;
  employmentType: string | null;
  payRate: string;
  payRateType: string;
  regularHours: number;
  overtimeHours: number;
  regularPay: number;
  overtimePay: number;
  grossPay: number;
  burdenRate: number;
  burdenedGrossPay: number;
  isPaid: boolean;
}

export interface ProjectPayrollSummary {
  projectId: string;
  projectName: string;
  totalRegularHours: number;
  totalOvertimeHours: number;
  totalGrossPay: number;
  totalBurdenedPay: number;
  employeeCount: number;
}

export interface PayrollReport {
  period: PayrollPeriod;
  companyId: string;
  companyName: string;
  laborBurdenMultiplier: number;
  overtimeMultiplier: number;
  employeeSummaries: EmployeePayrollSummary[];
  projectSummaries: ProjectPayrollSummary[];
  totals: {
    totalRegularHours: number;
    totalOvertimeHours: number;
    totalRegularPay: number;
    totalOvertimePay: number;
    totalGrossPay: number;
    totalBurdenedPay: number;
    employeeCount: number;
  };
  payrollRunId: string | null;
  isFinalized: boolean;
}

// ---- Helper: parse numeric from DB ----
function toNumber(val: string | null | undefined): number {
  if (val === null || val === undefined) return 0;
  return Number(val) || 0;
}

// ---- Service ----

export async function computePayrollReport(
  companyId: string,
  period: PayrollPeriod
): Promise<PayrollReport> {
  // Get company settings
  const compResult = await db
    .select()
    .from(companies)
    .where(eq(companies.id, companyId))
    .limit(1);

  if (compResult.length === 0) {
    throw new AppError(404, "Company not found");
  }

  const company = compResult[0];
  const laborBurdenMultiplier = toNumber(company.laborBurdenMultiplier);
  const overtimeMultiplier = toNumber(company.defaultOvertimeMultiplier);

  // Get approved time entries in the period
  const startDate = new Date(period.startDate);
  const endDate = new Date(period.endDate);

  const entries = await db
    .select()
    .from(timeEntries)
    .where(
      and(
        eq(timeEntries.companyId, companyId),
        eq(timeEntries.status, "approved"),
        gte(timeEntries.clockIn, startDate),
        lte(timeEntries.clockIn, endDate),
        isNull(timeEntries.deletedAt)
      )
    )
    .orderBy(timeEntries.employeeId);

  // Get all relevant employees
  const employeeIds = [...new Set(entries.map(e => e.employeeId))];
  const employeeResults = employeeIds.length > 0
    ? await db
        .select()
        .from(employees)
        .where(and(
          eq(employees.companyId, companyId),
          isNull(employees.deletedAt)
        ))
    : [];

  const employeeMap = new Map(employeeResults.map(e => [e.id, e]));

  // Get relevant projects
  const projectIds = [...new Set(entries.map(e => e.projectId))];
  const projectResults = projectIds.length > 0
    ? await db
        .select()
        .from(projects)
        .where(and(
          eq(projects.companyId, companyId),
          isNull(projects.deletedAt)
        ))
    : [];

  const projectMap = new Map(projectResults.map(p => [p.id, p]));

  // Build employee summaries
  const employeeSummaries: EmployeePayrollSummary[] = [];
  const projectHours: Record<string, { regular: number; overtime: number; grossPay: number; burdenedPay: number; employees: Set<string> }> = {};

  for (const empId of employeeIds) {
    const emp = employeeMap.get(empId);
    if (!emp) continue;

    const empEntries = entries.filter(e => e.employeeId === empId);
    const regularHours = empEntries.reduce((sum, e) => sum + toNumber(e.totalHours) - toNumber(e.overtimeHours), 0);
    const overtimeHours = empEntries.reduce((sum, e) => sum + toNumber(e.overtimeHours), 0);
    const payRate = toNumber(emp.payRate);
    const regularPay = regularHours * payRate;
    const overtimePay = overtimeHours * payRate * overtimeMultiplier;
    const grossPay = Math.round((regularPay + overtimePay) * 100) / 100;
    const burdenedGrossPay = Math.round(grossPay * laborBurdenMultiplier * 100) / 100;
    const isPaid = empEntries.every(e => e.isPaid);

    employeeSummaries.push({
      employeeId: empId,
      employeeName: `${emp.firstName} ${emp.lastName}`,
      employeeCode: emp.employeeCode,
      role: emp.role,
      employmentType: emp.employmentType,
      payRate: emp.payRate,
      payRateType: emp.payRateType,
      regularHours: Math.round(regularHours * 100) / 100,
      overtimeHours: Math.round(overtimeHours * 100) / 100,
      regularPay: Math.round(regularPay * 100) / 100,
      overtimePay: Math.round(overtimePay * 100) / 100,
      grossPay,
      burdenRate: laborBurdenMultiplier,
      burdenedGrossPay,
      isPaid,
    });

    // Accumulate project totals
    for (const entry of empEntries) {
      if (!projectHours[entry.projectId]) {
        projectHours[entry.projectId] = { regular: 0, overtime: 0, grossPay: 0, burdenedPay: 0, employees: new Set() };
      }
      projectHours[entry.projectId].regular += toNumber(entry.totalHours) - toNumber(entry.overtimeHours);
      projectHours[entry.projectId].overtime += toNumber(entry.overtimeHours);
      projectHours[entry.projectId].employees.add(empId);
    }
  }

  // Build project summaries
  const projectSummaries: ProjectPayrollSummary[] = Object.entries(projectHours).map(([projId, data]) => {
    const proj = projectMap.get(projId);
    const regPay = data.regular * (employeeSummaries.reduce((sum, es) => sum + es.regularPay / (es.regularHours || 1), 0) / employeeSummaries.length || 0);
    const otPay = data.overtime * (employeeSummaries.reduce((sum, es) => sum + es.overtimePay / (es.overtimeHours || 1), 0) / employeeSummaries.length || 0);
    const grossPay = Math.round((regPay + otPay) * 100) / 100;
    
    return {
      projectId: projId,
      projectName: proj?.name || "Unknown Project",
      totalRegularHours: Math.round(data.regular * 100) / 100,
      totalOvertimeHours: Math.round(data.overtime * 100) / 100,
      totalGrossPay: grossPay,
      totalBurdenedPay: Math.round(grossPay * laborBurdenMultiplier * 100) / 100,
      employeeCount: data.employees.size,
    };
  });

  // Compute totals
  const totalRegularHours = employeeSummaries.reduce((s, e) => s + e.regularHours, 0);
  const totalOvertimeHours = employeeSummaries.reduce((s, e) => s + e.overtimeHours, 0);
  const totalRegularPay = employeeSummaries.reduce((s, e) => s + e.regularPay, 0);
  const totalOvertimePay = employeeSummaries.reduce((s, e) => s + e.overtimePay, 0);
  const totalGrossPay = employeeSummaries.reduce((s, e) => s + e.grossPay, 0);
  const totalBurdenedPay = employeeSummaries.reduce((s, e) => s + e.burdenedGrossPay, 0);

  return {
    period,
    companyId,
    companyName: company.name,
    laborBurdenMultiplier,
    overtimeMultiplier,
    employeeSummaries,
    projectSummaries,
    totals: {
      totalRegularHours: Math.round(totalRegularHours * 100) / 100,
      totalOvertimeHours: Math.round(totalOvertimeHours * 100) / 100,
      totalRegularPay: Math.round(totalRegularPay * 100) / 100,
      totalOvertimePay: Math.round(totalOvertimePay * 100) / 100,
      totalGrossPay: Math.round(totalGrossPay * 100) / 100,
      totalBurdenedPay: Math.round(totalBurdenedPay * 100) / 100,
      employeeCount: employeeSummaries.length,
    },
    payrollRunId: null,
    isFinalized: false,
  };
}

export async function finalizePayrollRun(
  companyId: string,
  period: PayrollPeriod
): Promise<PayrollReport> {
  // First compute the report to verify data
  const report = await computePayrollReport(companyId, period);

  if (report.employeeSummaries.length === 0) {
    throw new AppError(400, "No approved time entries found in the specified period");
  }

  // Create a payroll run ID
  const payrollRunId = uuidv4();

  // Mark all approved, unpaid entries in the period as paid
  const startDate = new Date(period.startDate);
  const endDate = new Date(period.endDate);

  const result = await db
    .update(timeEntries)
    .set({
      isPaid: true,
      paidInPayrollId: payrollRunId,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(timeEntries.companyId, companyId),
        eq(timeEntries.status, "approved"),
        eq(timeEntries.isPaid, false),
        gte(timeEntries.clockIn, startDate),
        lte(timeEntries.clockIn, endDate),
        isNull(timeEntries.deletedAt)
      )
    );

  return {
    ...report,
    payrollRunId,
    isFinalized: true,
  };
}