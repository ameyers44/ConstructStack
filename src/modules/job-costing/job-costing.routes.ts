import { Router, Request, Response, NextFunction } from "express";
import { z } from "zod";
import { authGuard } from "../../middleware/auth.guard.js";
import * as jobCostService from "./job-costing.service.js";

const router = Router();

// ---- Validation Schemas ----

const createCostCodeSchema = z.object({
  code: z.string().min(1).max(50),
  name: z.string().min(1).max(255),
  description: z.string().optional(),
  costType: z.enum(["labor", "material", "equipment", "subcontract", "other"]),
  isBillable: z.boolean().optional(),
  budgetAmount: z.string().optional(),
  budgetHours: z.string().optional(),
  parentCodeId: z.string().uuid().optional(),
  sortOrder: z.string().optional(),
});

const updateCostCodeSchema = createCostCodeSchema.partial();

// ---- Helper ----

function asyncHandler(fn: (req: Request, res: Response, next: NextFunction) => Promise<any>) {
  return (req: Request, res: Response, next: NextFunction) => {
    fn(req, res, next).catch(next);
  };
}

// ---- Routes ----

/**
 * POST /api/projects/:projectId/cost-codes
 * Create a cost code under a project
 */
router.post(
  "/projects/:projectId/cost-codes",
  authGuard,
  asyncHandler(async (req: Request, res: Response) => {
    const input = createCostCodeSchema.parse(req.body);
    const costCode = await jobCostService.createCostCode(
      req.user!.companyId,
      req.params.projectId as string,
      input
    );
    res.status(201).json(costCode);
  })
);

/**
 * GET /api/projects/:projectId/cost-codes
 * List cost codes for a project
 */
router.get(
  "/projects/:projectId/cost-codes",
  authGuard,
  asyncHandler(async (req: Request, res: Response) => {
    const costCodes = await jobCostService.listCostCodesByProject(
      req.user!.companyId,
      req.params.projectId as string
    );
    res.json(costCodes);
  })
);

/**
 * PATCH /api/cost-codes/:id
 * Update a cost code
 */
router.patch(
  "/cost-codes/:id",
  authGuard,
  asyncHandler(async (req: Request, res: Response) => {
    const input = updateCostCodeSchema.parse(req.body);
    const costCode = await jobCostService.updateCostCode(
      req.user!.companyId,
      req.params.id as string,
      input
    );
    res.json(costCode);
  })
);

/**
 * DELETE /api/cost-codes/:id
 * Soft-delete a cost code
 */
router.delete(
  "/cost-codes/:id",
  authGuard,
  asyncHandler(async (req: Request, res: Response) => {
    await jobCostService.deleteCostCode(req.user!.companyId, req.params.id as string);
    res.json({ message: "Cost code deleted" });
  })
);

export { router as jobCostRouter };