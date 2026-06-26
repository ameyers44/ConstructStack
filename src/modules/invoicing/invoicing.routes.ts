import { Router, Request, Response, NextFunction } from "express";
import { z } from "zod";
import { authGuard } from "../../middleware/auth.guard.js";
import * as invoiceService from "./invoicing.service.js";

const router = Router();

// ---- Validation Schemas ----

const createInvoiceSchema = z.object({
  projectId: z.string().uuid(),
  invoiceNumber: z.string().min(1).max(100),
  invoiceType: z.enum(["aia", "standard"]).optional(),
  billToName: z.string().min(1).max(255),
  billToAddress: z.string().optional(),
  billToEmail: z.string().email().optional().or(z.literal("")),
  invoiceDate: z.string().min(1),
  dueDate: z.string().min(1),
  subtotal: z.string().optional(),
  taxAmount: z.string().optional(),
  totalAmount: z.string().min(1),
  amountPaid: z.string().optional(),
  balanceDue: z.string().min(1),
  // AIA fields (all optional — only used when invoiceType = "aia")
  aiaApplicationNumber: z.string().optional(),
  aiaContractSum: z.string().optional(),
  aiaPreviousCompleted: z.string().optional(),
  aiaThisPeriod: z.string().optional(),
  aiaTotalCompleted: z.string().optional(),
  aiaRetentionPercent: z.string().optional(),
  aiaRetentionAmount: z.string().optional(),
  aiaNetDue: z.string().optional(),
  notes: z.string().optional(),
  terms: z.string().optional(),
});

const updateInvoiceSchema = createInvoiceSchema.partial().extend({
  status: z.enum(["draft", "sent", "approved", "paid", "overdue", "cancelled"]).optional(),
});

const invoiceFiltersSchema = z.object({
  status: z.string().optional(),
  projectId: z.string().uuid().optional(),
  invoiceType: z.string().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  search: z.string().optional(),
  page: z.coerce.number().int().positive().optional().default(1),
  limit: z.coerce.number().int().positive().max(100).optional().default(20),
});

const lineItemSchema = z.object({
  jobCostCodeId: z.string().uuid().optional(),
  lineNumber: z.string().optional(),
  description: z.string().min(1),
  quantity: z.string().optional(),
  unitPrice: z.string().optional(),
  amount: z.string().min(1),
  // AIA line item fields
  aiaScheduledValue: z.string().optional(),
  aiaPreviousWorkCompleted: z.string().optional(),
  aiaWorkCompletedThisPeriod: z.string().optional(),
  aiaMaterialsStored: z.string().optional(),
  aiaTotalCompletedToDate: z.string().optional(),
  aiaBalanceToFinish: z.string().optional(),
  sortOrder: z.string().optional(),
});

const updateLineItemSchema = lineItemSchema.partial();

// ---- Helper ----

function asyncHandler(fn: (req: Request, res: Response, next: NextFunction) => Promise<any>) {
  return (req: Request, res: Response, next: NextFunction) => {
    fn(req, res, next).catch(next);
  };
}

// ---- Invoice Routes ----

router.post(
  "/invoices",
  authGuard,
  asyncHandler(async (req: Request, res: Response) => {
    const input = createInvoiceSchema.parse(req.body);
    const invoice = await invoiceService.createInvoice(req.user!.companyId, input);
    res.status(201).json(invoice);
  })
);

router.get(
  "/invoices",
  authGuard,
  asyncHandler(async (req: Request, res: Response) => {
    const filters = invoiceFiltersSchema.parse(req.query);
    const result = await invoiceService.listInvoices(req.user!.companyId, filters);
    res.json(result);
  })
);

router.get(
  "/invoices/:id",
  authGuard,
  asyncHandler(async (req: Request, res: Response) => {
    const invoice = await invoiceService.getInvoiceWithLineItems(req.user!.companyId, req.params.id as string);
    res.json(invoice);
  })
);

router.patch(
  "/invoices/:id",
  authGuard,
  asyncHandler(async (req: Request, res: Response) => {
    const input = updateInvoiceSchema.parse(req.body);
    const invoice = await invoiceService.updateInvoice(req.user!.companyId, req.params.id as string, input);
    res.json(invoice);
  })
);

router.delete(
  "/invoices/:id",
  authGuard,
  asyncHandler(async (req: Request, res: Response) => {
    await invoiceService.deleteInvoice(req.user!.companyId, req.params.id as string);
    res.json({ message: "Invoice deleted" });
  })
);

// ---- Invoice Line Item Routes ----

router.post(
  "/invoices/:id/line-items",
  authGuard,
  asyncHandler(async (req: Request, res: Response) => {
    const input = lineItemSchema.parse(req.body);
    const item = await invoiceService.addLineItem(req.user!.companyId, req.params.id as string, input);
    res.status(201).json(item);
  })
);

router.get(
  "/invoices/:id/line-items",
  authGuard,
  asyncHandler(async (req: Request, res: Response) => {
    const items = await invoiceService.listLineItems(req.params.id as string);
    res.json(items);
  })
);

router.patch(
  "/invoice-line-items/:lineItemId",
  authGuard,
  asyncHandler(async (req: Request, res: Response) => {
    const input = updateLineItemSchema.parse(req.body);
    const item = await invoiceService.updateLineItem(req.params.lineItemId as string, input);
    res.json(item);
  })
);

router.delete(
  "/invoice-line-items/:lineItemId",
  authGuard,
  asyncHandler(async (req: Request, res: Response) => {
    await invoiceService.deleteLineItem(req.params.lineItemId as string);
    res.json({ message: "Line item deleted" });
  })
);

export { router as invoiceRouter };