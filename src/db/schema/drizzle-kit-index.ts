// Drizzle-kit compatible schema entry point
// Uses direct imports without .js extensions for CJS compatibility
import { companies } from "./companies";
import { users, refreshTokens } from "./users";
import { employees } from "./employees";
import { projects, projectAssignments } from "./projects";
import { jobCostCodes } from "./job-cost-codes";
import { timeEntries } from "./time-entries";
import { invoices, invoiceLineItems } from "./invoices";
import { estimates, estimateLineItems } from "./estimates";
import { hrDocuments } from "./hr-documents";

export {
  companies,
  users,
  refreshTokens,
  employees,
  projects,
  projectAssignments,
  jobCostCodes,
  timeEntries,
  invoices,
  invoiceLineItems,
  estimates,
  estimateLineItems,
  hrDocuments,
};