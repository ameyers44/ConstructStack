import { Router, Request, Response, NextFunction } from "express";
import { z } from "zod";
import { authGuard } from "../../middleware/auth.guard.js";
import * as estimateService from "./estimates.service.js";

const router = Router();

// ---- Validation Schemas ----

const createEstimateSchema = z.object({
  estimateNumber: z.string().min(1).max(100),
  title: z.string().min(1).max(255),
  description: z.string().optional(),
  type: z.enum(["estimate", "bid", "proposal", "quote"]).optional(),
  clientName: z.string().min(1).max(255),
  clientEmail: z.string().email().optional().or(z.literal("")),
  clientPhone: z.string().max(20).optional(),
  clientAddress: z.string().optional(),
  projectAddress: z.string().optional(),
  projectCity: z.string().max(100).optional(),
  projectState: z.string().max(50).optional(),
  projectZipCode: z.string().max(20).optional(),
  subtotal: z.string().optional(),
  taxPercent: z.string().optional(),
  taxAmount: z.string().optional(),
  totalAmount: z.string().min(1),
  markupPercent: z.string().optional(),
  markupAmount: z.string().optional(),
  validUntil: z.string().optional(),
  notes: z.string().optional(),
  terms: z.string().optional(),
});

const updateEstimateSchema = createEstimateSchema.partial().extend({
  status: z.enum(["draft", "sent", "accepted", "rejected", "converted"]).optional(),
  rejectionReason: z.string().optional(),
});

const estimateFiltersSchema = z.object({
  status: z.string().optional(),
  clientName: z.string().optional(),
  type: z.string().optional(),
  search: z.string().optional(),
  page: z.coerce.number().int().positive().optional().default(1),
  limit: z.coerce.number().int().positive().max(100).optional().default(20),
});

const lineItemSchema = z.object({
  lineNumber: z.string().optional(),
  description: z.string().min(1),
  costType: z.enum(["labor", "material", "equipment", "subcontract", "other"]),
  quantity: z.string().optional(),
  unitType: z.string().max(50).optional(),
  unitCost: z.string().optional(),
  totalCost: z.string().min(1),
  markupPercent: z.string().optional(),
  totalPrice: z.string().min(1),
  notes: z.string().optional(),
  sortOrder: z.string().optional(),
});

const updateLineItemSchema = lineItemSchema.partial();

// ---- Helper ----

function asyncHandler(fn: (req: Request, res: Response, next: NextFunction) => Promise<any>) {
  return (req: Request, res: Response, next: NextFunction) => {
    fn(req, res, next).catch(next);
  };
}

// ---- Estimate Routes ----

router.post(
  "/estimates",
  authGuard,
  asyncHandler(async (req: Request, res: Response) => {
    const input = createEstimateSchema.parse(req.body);
    const estimate = await estimateService.createEstimate(req.user!.companyId, input, req.user!.userId);
    res.status(201).json(estimate);
  })
);

router.get(
  "/estimates",
  authGuard,
  asyncHandler(async (req: Request, res: Response) => {
    const filters = estimateFiltersSchema.parse(req.query);
    const result = await estimateService.listEstimates(req.user!.companyId, filters);
    res.json(result);
  })
);

router.get(
  "/estimates/:id",
  authGuard,
  asyncHandler(async (req: Request, res: Response) => {
    const estimate = await estimateService.getEstimateWithLineItems(req.user!.companyId, req.params.id as string);
    res.json(estimate);
  })
);

router.patch(
  "/estimates/:id",
  authGuard,
  asyncHandler(async (req: Request, res: Response) => {
    const input = updateEstimateSchema.parse(req.body);
    const estimate = await estimateService.updateEstimate(req.user!.companyId, req.params.id as string, input);
    res.json(estimate);
  })
);

router.delete(
  "/estimates/:id",
  authGuard,
  asyncHandler(async (req: Request, res: Response) => {
    await estimateService.deleteEstimate(req.user!.companyId, req.params.id as string);
    res.json({ message: "Estimate deleted" });
  })
);

// ---- Estimate Conversion ----

router.post(
  "/estimates/:id/convert",
  authGuard,
  asyncHandler(async (req: Request, res: Response) => {
    const result = await estimateService.convertEstimateToProject(req.user!.companyId, req.params.id as string);
    res.json(result);
  })
);

// ---- Line Item Routes ----

router.post(
  "/estimates/:id/line-items",
  authGuard,
  asyncHandler(async (req: Request, res: Response) => {
    const input = lineItemSchema.parse(req.body);
    const item = await estimateService.addLineItem(req.user!.companyId, req.params.id as string, input);
    res.status(201).json(item);
  })
);

router.get(
  "/estimates/:id/line-items",
  authGuard,
  asyncHandler(async (req: Request, res: Response) => {
    const items = await estimateService.listLineItems(req.params.id as string);
    res.json(items);
  })
);

router.patch(
  "/estimate-line-items/:lineItemId",
  authGuard,
  asyncHandler(async (req: Request, res: Response) => {
    const input = updateLineItemSchema.parse(req.body);
    const item = await estimateService.updateLineItem(req.params.lineItemId as string, input);
    res.json(item);
  })
);

router.delete(
  "/estimate-line-items/:lineItemId",
  authGuard,
  asyncHandler(async (req: Request, res: Response) => {
    await estimateService.deleteLineItem(req.params.lineItemId as string);
    res.json({ message: "Line item deleted" });
  })
);

export { router as estimateRouter };