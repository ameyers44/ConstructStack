// Types matching the ConstructStack backend project schema

export type ProjectStatus = "planning" | "active" | "on-hold" | "completed" | "cancelled";
export type CostType = "labor" | "material" | "equipment" | "subcontract";

export interface CostCode {
  id?: string;
  code: string;
  description: string;
  costType: CostType;
  budgetAmount: number;
  budgetHours?: number;
  actualAmount?: number;
  actualHours?: number;
  parentCodeId?: string;
  projectId?: string;
  status?: "active" | "inactive";
}

export interface ProjectData {
  id?: string;
  name: string;
  client?: string;
  location?: string;
  status: ProjectStatus;
  contractAmount: number;
  budgetAmount?: number;
  spentAmount?: number;
  startDate?: string;
  endDate?: string;
  description?: string;
  retentionPercent?: number;
  costCodes?: CostCode[];
  // Computed fields
  progress?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface ProjectListFilters {
  status?: ProjectStatus | "";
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