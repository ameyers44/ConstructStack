import { Router, Request, Response, NextFunction } from "express";
import { z } from "zod";
import { authGuard } from "../../middleware/auth.guard.js";
import * as payrollService from "./payroll.service.js";

const router = Router();

// ---- Validation Schemas ----

const payrollPeriodSchema = z.object({
  startDate: z.string().min(1),
  endDate: z.string().min(1),
});

// ---- Helper ----

function asyncHandler(fn: (req: Request, res: Response, next: NextFunction) => Promise<any>) {
  return (req: Request, res: Response, next: NextFunction) => {
    fn(req, res, next).catch(next);
  };
}

// ---- Routes ----

/**
 * POST /api/payroll/report
 * Compute a payroll report for a given period (does NOT mark as paid)
 */
router.post(
  "/payroll/report",
  authGuard,
  asyncHandler(async (req: Request, res: Response) => {
    const period = payrollPeriodSchema.parse(req.body);
    const report = await payrollService.computePayrollReport(
      req.user!.companyId,
      period
    );
    res.json(report);
  })
);

/**
 * POST /api/payroll/finalize
 * Run payroll — compute report AND mark time entries as paid
 */
router.post(
  "/payroll/finalize",
  authGuard,
  asyncHandler(async (req: Request, res: Response) => {
    const period = payrollPeriodSchema.parse(req.body);
    const report = await payrollService.finalizePayrollRun(
      req.user!.companyId,
      period
    );
    res.json(report);
  })
);

export { router as payrollRouter };