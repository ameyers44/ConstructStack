// Types matching the ConstructStack backend time tracking schema

export type TimeEntryStatus = "active" | "pending" | "approved" | "rejected";

export interface TimeEntry {
  id: string;
  employeeId: string;
  employeeName?: string;
  projectId?: string;
  projectName?: string;
  clockIn: string; // ISO datetime
  clockOut?: string; // ISO datetime
  latitude?: number;
  longitude?: number;
  totalHours?: number;
  regularHours?: number;
  overtimeHours?: number;
  status: TimeEntryStatus;
  notes?: string;
  approvedBy?: string;
  approvedAt?: string;
  createdAt?: string;
}

export interface ClockInRequest {
  projectId?: string;
  latitude?: number;
  longitude?: number;
  notes?: string;
}

export interface ActiveClockIn {
  id: string;
  employeeId: string;
  employeeName?: string;
  projectId?: string;
  projectName?: string;
  clockIn: string;
  latitude?: number;
  longitude?: number;
  elapsedSeconds: number;
}

export interface WeeklySummary {
  regular: number;
  overtime: number;
  total: number;
  days: {
    date: string;
    regular: number;
    overtime: number;
  }[];
}

export interface TimeEntryFilters {
  dateFrom?: string;
  dateTo?: string;
  projectId?: string;
  employeeId?: string;
  status?: TimeEntryStatus | "";
  page?: number;
  limit?: number;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}