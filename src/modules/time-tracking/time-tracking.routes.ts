import { Router, Request, Response, NextFunction } from "express";
import { z } from "zod";
import { authGuard } from "../../middleware/auth.guard.js";
import * as timeTrackingService from "./time-tracking.service.js";

const router = Router();

// ---- Validation Schemas ----

const clockInSchema = z.object({
  employeeId: z.string().uuid(),
  projectId: z.string().uuid(),
  jobCostCodeId: z.string().uuid().optional(),
  clockInLat: z.string().optional(),
  clockInLng: z.string().optional(),
  clockInAccuracy: z.string().optional(),
  note: z.string().optional(),
});

const clockOutSchema = z.object({
  clockOutLat: z.string().optional(),
  clockOutLng: z.string().optional(),
  clockOutAccuracy: z.string().optional(),
  note: z.string().optional(),
});

const breadcrumbSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  accuracy: z.number().min(0),
  timestamp: z.string().datetime(),
});

const timeEntryFiltersSchema = z.object({
  employeeId: z.string().uuid().optional(),
  projectId: z.string().uuid().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  status: z.enum(["pending", "approved", "rejected"]).optional(),
  page: z.coerce.number().int().positive().optional().default(1),
  limit: z.coerce.number().int().positive().max(100).optional().default(20),
});

const approveSchema = z.object({
  action: z.enum(["approve", "reject"]),
  rejectionReason: z.string().optional(),
});

// ---- Helper ----

function asyncHandler(fn: (req: Request, res: Response, next: NextFunction) => Promise<any>) {
  return (req: Request, res: Response, next: NextFunction) => {
    fn(req, res, next).catch(next);
  };
}

// ---- Routes ----

/**
 * POST /api/time-entries/clock-in
 * Clock in — create a new time entry with GPS
 */
router.post(
  "/clock-in",
  authGuard,
  asyncHandler(async (req: Request, res: Response) => {
    const input = clockInSchema.parse(req.body);
    const entry = await timeTrackingService.clockIn(req.user!.companyId, input);
    res.status(201).json(entry);
  })
);

/**
 * POST /api/time-entries/:id/clock-out
 * Clock out — set clock-out time, compute hours
 */
router.post(
  "/:id/clock-out",
  authGuard,
  asyncHandler(async (req: Request, res: Response) => {
    const input = clockOutSchema.parse(req.body);
    const entry = await timeTrackingService.clockOut(
      req.user!.companyId,
      req.params.id as string,
      input
    );
    res.json(entry);
  })
);

/**
 * GET /api/time-entries/active
 * Get the currently active time entry for the requesting user's employee
 */
router.get(
  "/active",
  authGuard,
  asyncHandler(async (req: Request, res: Response) => {
    const employeeId = req.query.employeeId as string | undefined;
    if (!employeeId) {
      res.status(400).json({ error: "employeeId query parameter is required" });
      return;
    }

    const entry = await timeTrackingService.getActiveEntry(
      req.user!.companyId,
      employeeId
    );

    if (!entry) {
      res.json(null);
      return;
    }

    res.json(entry);
  })
);

/**
 * GET /api/time-entries
 * List time entries with filters
 */
router.get(
  "/",
  authGuard,
  asyncHandler(async (req: Request, res: Response) => {
    const filters = timeEntryFiltersSchema.parse(req.query);
    const result = await timeTrackingService.listTimeEntries(
      req.user!.companyId,
      filters
    );
    res.json(result);
  })
);

/**
 * GET /api/time-entries/:id
 * Get a specific time entry
 */
router.get(
  "/:id",
  authGuard,
  asyncHandler(async (req: Request, res: Response) => {
    const entry = await timeTrackingService.getEntryById(
      req.user!.companyId,
      req.params.id as string
    );
    res.json(entry);
  })
);

/**
 * POST /api/time-entries/:id/approve
 * Approve or reject a time entry
 */
router.post(
  "/:id/approve",
  authGuard,
  asyncHandler(async (req: Request, res: Response) => {
    const { action, rejectionReason } = approveSchema.parse(req.body);

    let entry;
    if (action === "approve") {
      entry = await timeTrackingService.approveEntry(
        req.user!.companyId,
        req.params.id as string,
        req.user!.userId
      );
    } else {
      if (!rejectionReason) {
        res.status(400).json({ error: "Rejection reason is required when rejecting" });
        return;
      }
      entry = await timeTrackingService.rejectEntry(
        req.user!.companyId,
        req.params.id as string,
        req.user!.userId,
        rejectionReason
      );
    }

    res.json(entry);
  })
);

/**
 * POST /api/time-entries/:id/breadcrumbs
 * Add a GPS breadcrumb to an active time entry
 */
router.post(
  "/:id/breadcrumbs",
  authGuard,
  asyncHandler(async (req: Request, res: Response) => {
    const breadcrumb = breadcrumbSchema.parse(req.body);
    const result = await timeTrackingService.addGpsBreadcrumb(
      req.user!.companyId,
      req.params.id as string,
      breadcrumb
    );
    res.json(result);
  })
);

export { router as timeTrackingRouter };