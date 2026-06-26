// Types matching the ConstructStack backend payroll schema

export type PayrollRunStatus = "draft" | "finalized";

export interface PayrollRun {
  id?: string;
  periodStart: string;
  periodEnd: string;
  payDate: string;
  grossPay: number;
  netPay: number;
  employerTaxes?: number;
  employeeCount: number;
  status: PayrollRunStatus;
  finalizedAt?: string;
  createdAt?: string;
}

export interface PayrollEmployeeBreakdown {
  employeeId: string;
  employeeName: string;
  payType: "hourly" | "salary";
  payRate: number;
  regularHours: number;
  overtimeHours: number;
  grossPay: number;
  deductions?: number;
  netPay?: number;
  employerBurden?: number;
}

export interface PayrollReport {
  periodStart: string;
  periodEnd: string;
  employeeCount: number;
  totalRegularHours: number;
  totalOvertimeHours: number;
  grossPay: number;
  employerTaxes: number;
  totalPay: number;
  employees: PayrollEmployeeBreakdown[];
}

export interface PayrollFilters {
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

export function formatCurrency(val: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(val);
}

export function formatHours(hours: number): string {
  const whole = Math.floor(hours);
  const frac = Math.round((hours - whole) * 60);
  return frac > 0 ? `${whole}h ${frac}m` : `${whole}h`;
}