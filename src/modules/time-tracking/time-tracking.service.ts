import { db } from "../../db/index.js";
import { timeEntries } from "../../db/schema/time-entries.js";
import { employees } from "../../db/schema/employees.js";
import { eq, and, isNull, gte, lte, sql } from "drizzle-orm";
import { v4 as uuidv4 } from "uuid";
import { AppError } from "../../middleware/error-handler.js";

// ---- Types ----
export interface ClockInInput {
  employeeId: string;
  projectId: string;
  jobCostCodeId?: string;
  clockInLat?: string;
  clockInLng?: string;
  clockInAccuracy?: string;
  note?: string;
}

export interface ClockOutInput {
  clockOutLat?: string;
  clockOutLng?: string;
  clockOutAccuracy?: string;
  note?: string;
}

export interface GpsBreadcrumb {
  lat: number;
  lng: number;
  accuracy: number;
  timestamp: string;
}

export interface TimeEntryFilters {
  employeeId?: string;
  projectId?: string;
  startDate?: string;
  endDate?: string;
  status?: string;
  page?: number;
  limit?: number;
}

// ---- Overtime Calculation ----
// Simple rule: hours > 8 in a day = overtime
// More sophisticated weekly overtime could be added later
export function computeOvertime(clockIn: Date, clockOut: Date, overtimeEligible: boolean): {
  totalHours: number;
  overtimeHours: number;
} {
  const diffMs = clockOut.getTime() - clockIn.getTime();
  const totalHours = Math.round((diffMs / (1000 * 60 * 60)) * 100) / 100;

  if (!overtimeEligible) {
    return { totalHours, overtimeHours: 0 };
  }

  // Simple daily overtime: anything over 8 hours
  const regularHours = 8;
  const overtimeHours = totalHours > regularHours
    ? Math.round((totalHours - regularHours) * 100) / 100
    : 0;

  return { totalHours, overtimeHours };
}

// ---- Service ----

export async function clockIn(companyId: string, input: ClockInInput) {
  // Check for active time entry (employee already clocked in)
  const activeEntry = await getActiveEntry(companyId, input.employeeId);
  if (activeEntry) {
    throw new AppError(409, "Employee already has an active time entry. Clock out first.");
  }

  const entryId = uuidv4();
  const now = new Date();

  await db.insert(timeEntries).values({
    id: entryId,
    companyId,
    employeeId: input.employeeId,
    projectId: input.projectId,
    jobCostCodeId: input.jobCostCodeId,
    clockIn: now,
    clockInLat: input.clockInLat,
    clockInLng: input.clockInLng,
    clockInAccuracy: input.clockInAccuracy,
    note: input.note,
    status: "pending",
  });

  return getEntryById(companyId, entryId);
}

export async function clockOut(
  companyId: string,
  entryId: string,
  input: ClockOutInput
) {
  const entry = await getEntryById(companyId, entryId);

  if (entry.clockOut) {
    throw new AppError(409, "Time entry already has a clock-out time");
  }

  const now = new Date();

  // Get employee for overtime eligibility
  const empResult = await db
    .select()
    .from(employees)
    .where(eq(employees.id, entry.employeeId))
    .limit(1);

  const overtimeEligible = empResult.length > 0 ? empResult[0].overtimeEligible : true;

  const { totalHours, overtimeHours } = computeOvertime(
    entry.clockIn,
    now,
    overtimeEligible
  );

  await db
    .update(timeEntries)
    .set({
      clockOut: now,
      clockOutLat: input.clockOutLat,
      clockOutLng: input.clockOutLng,
      clockOutAccuracy: input.clockOutAccuracy,
      totalHours: String(totalHours) as any,
      overtimeHours: String(overtimeHours) as any,
      note: input.note ? sql`CONCAT(${timeEntries.note}, '\n', ${input.note})` : undefined,
      updatedAt: now,
    })
    .where(eq(timeEntries.id, entryId));

  return getEntryById(companyId, entryId);
}

export async function getActiveEntry(companyId: string, employeeId: string) {
  const results = await db
    .select()
    .from(timeEntries)
    .where(
      and(
        eq(timeEntries.companyId, companyId),
        eq(timeEntries.employeeId, employeeId),
        isNull(timeEntries.clockOut),
        isNull(timeEntries.deletedAt)
      )
    )
    .limit(1);

  return results[0] || null;
}

export async function getEntryById(companyId: string, entryId: string) {
  const results = await db
    .select()
    .from(timeEntries)
    .where(
      and(
        eq(timeEntries.id, entryId),
        eq(timeEntries.companyId, companyId),
        isNull(timeEntries.deletedAt)
      )
    )
    .limit(1);

  if (results.length === 0) {
    throw new AppError(404, `Time entry with id '${entryId}' not found`);
  }

  return results[0];
}

export async function listTimeEntries(companyId: string, filters: TimeEntryFilters = {}) {
  const conditions = [
    eq(timeEntries.companyId, companyId),
    isNull(timeEntries.deletedAt),
  ];

  if (filters.employeeId) {
    conditions.push(eq(timeEntries.employeeId, filters.employeeId));
  }
  if (filters.projectId) {
    conditions.push(eq(timeEntries.projectId, filters.projectId));
  }
  if (filters.status) {
    conditions.push(eq(timeEntries.status, filters.status));
  }
  if (filters.startDate) {
    conditions.push(gte(timeEntries.clockIn, new Date(filters.startDate)));
  }
  if (filters.endDate) {
    conditions.push(lte(timeEntries.clockOut || timeEntries.clockIn, new Date(filters.endDate)));
  }

  const page = filters.page || 1;
  const limit = Math.min(filters.limit || 20, 100);
  const offset = (page - 1) * limit;

  const results = await db
    .select()
    .from(timeEntries)
    .where(and(...conditions))
    .orderBy(sql`${timeEntries.clockIn} DESC`)
    .limit(limit)
    .offset(offset);

  const countResult = await db
    .select({ count: sql<number>`count(*)` })
    .from(timeEntries)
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

export async function approveEntry(
  companyId: string,
  entryId: string,
  approvedBy: string
) {
  const entry = await getEntryById(companyId, entryId);

  if (entry.status !== "pending") {
    throw new AppError(409, `Cannot approve entry with status '${entry.status}'`);
  }

  await db
    .update(timeEntries)
    .set({
      status: "approved",
      approvedBy,
      approvedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(timeEntries.id, entryId));

  return getEntryById(companyId, entryId);
}

export async function rejectEntry(
  companyId: string,
  entryId: string,
  approvedBy: string,
  rejectionReason: string
) {
  const entry = await getEntryById(companyId, entryId);

  if (entry.status !== "pending") {
    throw new AppError(409, `Cannot reject entry with status '${entry.status}'`);
  }

  await db
    .update(timeEntries)
    .set({
      status: "rejected",
      approvedBy,
      approvedAt: new Date(),
      rejectionReason,
      updatedAt: new Date(),
    })
    .where(eq(timeEntries.id, entryId));

  return getEntryById(companyId, entryId);
}

export async function addGpsBreadcrumb(
  companyId: string,
  entryId: string,
  breadcrumb: GpsBreadcrumb
) {
  const entry = await getEntryById(companyId, entryId);

  // Get current breadcrumbs
  const currentBreadcrumbs = (entry.gpsBreadcrumbs as GpsBreadcrumb[]) || [];

  // Append new breadcrumb
  const updatedBreadcrumbs = [...currentBreadcrumbs, breadcrumb];

  await db
    .update(timeEntries)
    .set({
      gpsBreadcrumbs: updatedBreadcrumbs as any,
      updatedAt: new Date(),
    })
    .where(eq(timeEntries.id, entryId));

  return { breadcrumbs: updatedBreadcrumbs };
}