// Shared types used across modules

export interface PaginationParams {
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

export type CompanyRole = "admin" | "manager" | "employee";
export type EmployeeStatus = "active" | "inactive" | "terminated";
export type InvoiceStatus = "draft" | "sent" | "approved" | "paid" | "overdue" | "cancelled";
export type InvoiceType = "aia" | "standard";
export type EstimateStatus = "draft" | "sent" | "accepted" | "rejected" | "converted";
export type ProjectStatus = "planning" | "active" | "on-hold" | "completed" | "cancelled";