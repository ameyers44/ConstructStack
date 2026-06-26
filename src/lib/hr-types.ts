// Types matching the ConstructStack backend HR/employee schema

export type EmployeeStatus = "active" | "on-leave" | "terminated" | "inactive";
export type PayType = "hourly" | "salary";

export interface EmployeeData {
  id?: string;
  firstName: string;
  lastName: string;
  email?: string;
  phone?: string;
  role: string;
  department?: string;
  status: EmployeeStatus;
  payType: PayType;
  payRate: number;
  payPeriod?: string;
  hireDate?: string;
  terminationDate?: string;
  emergencyContact?: string;
  emergencyPhone?: string;
  notes?: string;
  createdAt?: string;
  updatedAt?: string;
}

export type DocStatus = "valid" | "expiring-soon" | "expired" | "pending";

export interface HRDocument {
  id?: string;
  employeeId: string;
  employeeName?: string;
  documentType: string;
  fileName: string;
  fileUrl?: string;
  issueDate?: string;
  expiryDate?: string;
  status: DocStatus;
  notes?: string;
  uploadedAt?: string;
}

export interface EmployeeFilters {
  search?: string;
  status?: EmployeeStatus | "";
  role?: string;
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

export function computeDocStatus(expiryDate?: string): DocStatus {
  if (!expiryDate) return "valid";
  const now = new Date();
  const expiry = new Date(expiryDate);
  const diffMs = expiry.getTime() - now.getTime();
  const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  if (diffDays < 0) return "expired";
  if (diffDays <= 30) return "expiring-soon";
  return "valid";
}

export const DOC_STATUS_VARIANTS: Record<DocStatus, "success" | "warning" | "danger" | "info" | "default"> = {
  valid: "success",
  "expiring-soon": "warning",
  expired: "danger",
  pending: "default",
};

export const EMPLOYEE_STATUS_VARIANTS: Record<EmployeeStatus, "success" | "warning" | "danger" | "info" | "default"> = {
  active: "success",
  "on-leave": "warning",
  terminated: "danger",
  inactive: "default",
};

const DAY_MS = 1000 * 60 * 60 * 24;

export function getDaysUntilExpiry(expiryDate?: string): number | null {
  if (!expiryDate) return null;
  return Math.ceil((new Date(expiryDate).getTime() - Date.now()) / DAY_MS);
}

export function formatPayRate(payType: PayType, payRate: number): string {
  if (payType === "hourly") {
    return `$${payRate.toFixed(2)}/hr`;
  }
  return `$${payRate.toLocaleString("en-US")}/yr`;
}