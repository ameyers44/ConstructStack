// Types matching the ConstructStack backend invoice schema

export type InvoiceStatus = "draft" | "sent" | "approved" | "paid" | "overdue" | "cancelled";
export type InvoiceType = "aia" | "standard";

export interface InvoiceLineItem {
  id?: string;
  description: string;
  quantity: number;
  unitPrice: number;
  amount: number;

  // AIA-specific fields (schedule of values)
  material?: number;
  labor?: number;
  equipment?: number;
  subcontract?: number;
  previousCompleted?: number;
  thisPeriod?: number;
  remaining?: number;
}

export interface InvoiceData {
  id?: string;
  invoiceNumber: string;
  projectId: string;
  projectName?: string;
  type: InvoiceType;
  status: InvoiceStatus;
  issueDate: string;
  dueDate: string;

  // Common financial fields
  subtotal: number;
  tax?: number;
  total: number;
  amountPaid?: number;
  balanceDue?: number;

  // AIA G702/G703 specific
  applicationNumber?: number;
  contractSum?: number;
  previousCompletedTotal?: number;
  thisPeriodTotal?: number;
  totalCompletedNet?: number;
  retentionPercent?: number;
  retentionAmount?: number;
  netDue?: number;
  scheduleOfValues?: InvoiceLineItem[];

  // Standard AR
  lineItems?: InvoiceLineItem[];

  // Metadata
  notes?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface InvoiceListFilters {
  status?: InvoiceStatus | "";
  type?: InvoiceType | "";
  dateFrom?: string;
  dateTo?: string;
  search?: string;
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