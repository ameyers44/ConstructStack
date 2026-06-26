import express from "express";
import cors from "cors";
import helmet from "helmet";
import { env } from "./config/env.js";
import { errorHandler } from "./middleware/error-handler.js";
import { requestLogger } from "./middleware/request-logger.js";
import { authRouter } from "./modules/auth/auth.routes.js";
import { projectRouter } from "./modules/projects/projects.routes.js";
import { jobCostRouter } from "./modules/job-costing/job-costing.routes.js";
import { timeTrackingRouter } from "./modules/time-tracking/time-tracking.routes.js";
import { employeeRouter } from "./modules/employees/employees.routes.js";
import { estimateRouter } from "./modules/estimates/estimates.routes.js";
import { invoiceRouter } from "./modules/invoicing/invoicing.routes.js";
import { payrollRouter } from "./modules/payroll/payroll.routes.js";
import { reportRouter } from "./modules/job-costing/reports.routes.js";

const app = express();

// Global middleware
app.use(helmet());
app.use(
  cors({
    origin: env.CORS_ORIGIN,
    credentials: true,
  })
);
app.use(express.json());
app.use(requestLogger);

// Health check
app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

// API Routes — all mounted under /api
app.use("/api/auth", authRouter);
app.use("/api", projectRouter);           // /api/projects, /api/projects/:id
app.use("/api", jobCostRouter);           // /api/projects/:pid/cost-codes, /api/cost-codes/:id
app.use("/api/time-entries", timeTrackingRouter);
app.use("/api", employeeRouter);          // /api/employees, /api/hr/documents
app.use("/api", estimateRouter);          // /api/estimates, /api/estimates/:id/line-items
app.use("/api", invoiceRouter);           // /api/invoices, /api/invoices/:id/line-items
app.use("/api", payrollRouter);           // /api/payroll/report, /api/payroll/finalize
app.use("/api", reportRouter);            // /api/reports/job-costing, /api/reports/wip

// Error handler (must be last)
app.use(errorHandler);

export { app };