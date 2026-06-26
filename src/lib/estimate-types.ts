// Types matching the ConstructStack backend estimate schema

export type EstimateStatus = "draft" | "sent" | "accepted" | "rejected" | "converted";

export interface EstimateLineItem {
  id?: string;
  description: string;
  quantity: number;
  unitPrice: number;
  amount: number;
  costType?: "material" | "labor" | "equipment" | "subcontract" | "other";
  notes?: string;
}

export interface EstimateData {
  id?: string;
  estimateNumber: string;
  projectName: string;
  client?: string;
  clientEmail?: string;
  clientPhone?: string;
  location?: string;
  status: EstimateStatus;

  // Financial
  subtotal: number;
  markupPercent?: number;
  markupAmount?: number;
  taxPercent?: number;
  taxAmount?: number;
  total: number;

  // Dates
  issueDate: string;
  validUntil?: string;

  // Line items
  lineItems?: EstimateLineItem[];

  // Converted project reference
  convertedProjectId?: string;
  convertedProjectName?: string;

  // Metadata
  notes?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface EstimateListFilters {
  status?: EstimateStatus | "";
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