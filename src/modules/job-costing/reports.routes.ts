import { Router, Request, Response, NextFunction } from "express";
import { z } from "zod";
import { authGuard } from "../../middleware/auth.guard.js";
import * as reportsService from "./reports.service.js";

const router = Router();

// ---- Helper ----

function asyncHandler(fn: (req: Request, res: Response, next: NextFunction) => Promise<any>) {
  return (req: Request, res: Response, next: NextFunction) => {
    fn(req, res, next).catch(next);
  };
}

// ---- Routes ----

/**
 * GET /api/reports/job-costing
 * Cost summary by project — actual vs budget for labor (by cost type)
 */
router.get(
  "/reports/job-costing",
  authGuard,
  asyncHandler(async (req: Request, res: Response) => {
    const summaries = await reportsService.getProjectCostSummary(req.user!.companyId);
    res.json(summaries);
  })
);

/**
 * GET /api/reports/job-costing/:projectId/cost-codes
 * Cost breakdown by cost code within a project
 */
router.get(
  "/reports/job-costing/:projectId/cost-codes",
  authGuard,
  asyncHandler(async (req: Request, res: Response) => {
    const breakdown = await reportsService.getCostCodeBreakdown(
      req.user!.companyId,
      req.params.projectId as string
    );
    res.json(breakdown);
  })
);

/**
 * GET /api/reports/job-costing/employees
 * Cost summary by employee
 */
router.get(
  "/reports/job-costing/employees",
  authGuard,
  asyncHandler(async (req: Request, res: Response) => {
    const summaries = await reportsService.getEmployeeCostSummary(req.user!.companyId);
    res.json(summaries);
  })
);

/**
 * GET /api/reports/wip
 * Work in Progress report — % complete, budget remaining, over/under billing
 */
router.get(
  "/reports/wip",
  authGuard,
  asyncHandler(async (req: Request, res: Response) => {
    const reports = await reportsService.getWipReport(req.user!.companyId);
    res.json(reports);
  })
);

export { router as reportRouter };