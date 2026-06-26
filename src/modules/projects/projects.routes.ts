import { Router, Request, Response, NextFunction } from "express";
import { z } from "zod";
import { authGuard } from "../../middleware/auth.guard.js";
import * as projectService from "./projects.service.js";

const router = Router();

// ---- Validation Schemas ----

const createProjectSchema = z.object({
  name: z.string().min(1).max(255),
  projectNumber: z.string().max(50).optional(),
  description: z.string().optional(),
  status: z.enum(["planning", "active", "on-hold", "completed", "cancelled"]).optional(),
  address: z.string().optional(),
  city: z.string().max(100).optional(),
  state: z.string().max(50).optional(),
  zipCode: z.string().max(20).optional(),
  clientName: z.string().max(255).optional(),
  clientContact: z.string().max(255).optional(),
  clientEmail: z.string().email().optional().or(z.literal("")),
  clientPhone: z.string().max(20).optional(),
  contractAmount: z.string().optional(),
  estimatedCost: z.string().optional(),
  retentionPercent: z.string().optional(),
  startDate: z.string().optional(),
  estimatedEndDate: z.string().optional(),
  notes: z.string().optional(),
});

const updateProjectSchema = createProjectSchema.partial();

const projectFiltersSchema = z.object({
  status: z.string().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  search: z.string().optional(),
  page: z.coerce.number().int().positive().optional().default(1),
  limit: z.coerce.number().int().positive().max(100).optional().default(20),
});

// ---- Helper ----

function asyncHandler(fn: (req: Request, res: Response, next: NextFunction) => Promise<any>) {
  return (req: Request, res: Response, next: NextFunction) => {
    fn(req, res, next).catch(next);
  };
}

// ---- Routes ----

/**
 * POST /api/projects
 * Create a new project
 */
router.post(
  "/",
  authGuard,
  asyncHandler(async (req: Request, res: Response) => {
    const input = createProjectSchema.parse(req.body);
    const project = await projectService.createProject(req.user!.companyId, input);
    res.status(201).json(project);
  })
);

/**
 * GET /api/projects
 * List projects with optional filters
 */
router.get(
  "/",
  authGuard,
  asyncHandler(async (req: Request, res: Response) => {
    const filters = projectFiltersSchema.parse(req.query);
    const result = await projectService.listProjects(req.user!.companyId, filters);
    res.json(result);
  })
);

/**
 * GET /api/projects/:id
 * Get project by ID (includes cost codes and budget summary)
 */
router.get(
  "/:id",
  authGuard,
  asyncHandler(async (req: Request, res: Response) => {
    const project = await projectService.getProjectWithCostCodes(
      req.user!.companyId,
      req.params.id as string
    );
    res.json(project);
  })
);

/**
 * PATCH /api/projects/:id
 * Update a project
 */
router.patch(
  "/:id",
  authGuard,
  asyncHandler(async (req: Request, res: Response) => {
    const input = updateProjectSchema.parse(req.body);
    const project = await projectService.updateProject(
      req.user!.companyId,
      req.params.id as string,
      input
    );
    res.json(project);
  })
);

/**
 * DELETE /api/projects/:id
 * Soft-delete a project
 */
router.delete(
  "/:id",
  authGuard,
  asyncHandler(async (req: Request, res: Response) => {
    await projectService.deleteProject(req.user!.companyId, req.params.id as string);
    res.json({ message: "Project deleted" });
  })
);

export { router as projectRouter };