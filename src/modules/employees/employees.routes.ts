import { Router, Request, Response, NextFunction } from "express";
import { z } from "zod";
import { authGuard } from "../../middleware/auth.guard.js";
import * as employeeService from "./employees.service.js";

const router = Router();

// ---- Validation Schemas ----

const createEmployeeSchema = z.object({
  employeeCode: z.string().max(50).optional(),
  firstName: z.string().min(1).max(100),
  lastName: z.string().min(1).max(100),
  email: z.string().email().optional().or(z.literal("")),
  phone: z.string().max(20).optional(),
  address: z.string().optional(),
  role: z.string().max(50).optional(),
  employmentType: z.enum(["hourly", "salary", "subcontractor"]).optional(),
  status: z.enum(["active", "inactive", "terminated"]).optional(),
  hireDate: z.string().optional(),
  terminationDate: z.string().optional(),
  payRate: z.string().min(1),
  payRateType: z.enum(["hourly", "annual", "per_diem"]).optional(),
  overtimeEligible: z.boolean().optional(),
  gpsTrackingEnabled: z.boolean().optional(),
  ssnLastFour: z.string().max(4).optional(),
  emergencyContact: z.object({
    name: z.string().optional(),
    phone: z.string().optional(),
    relationship: z.string().optional(),
  }).optional(),
});

const updateEmployeeSchema = createEmployeeSchema.partial();

const employeeFiltersSchema = z.object({
  status: z.string().optional(),
  role: z.string().optional(),
  employmentType: z.string().optional(),
  search: z.string().optional(),
  page: z.coerce.number().int().positive().optional().default(1),
  limit: z.coerce.number().int().positive().max(100).optional().default(20),
});

const createHrDocSchema = z.object({
  employeeId: z.string().uuid(),
  documentType: z.string().min(1).max(50),
  documentName: z.string().min(1).max(255),
  description: z.string().optional(),
  fileName: z.string().min(1).max(255),
  fileSize: z.string().optional(),
  mimeType: z.string().max(100).optional(),
  storagePath: z.string().min(1),
  storageProvider: z.string().max(50).optional(),
  category: z.string().max(100).optional(),
  tags: z.array(z.string()).optional(),
  issueDate: z.string().optional(),
  expiryDate: z.string().optional(),
  isVerified: z.boolean().optional(),
});

const updateHrDocSchema = createHrDocSchema.partial();

// ---- Helper ----

function asyncHandler(fn: (req: Request, res: Response, next: NextFunction) => Promise<any>) {
  return (req: Request, res: Response, next: NextFunction) => {
    fn(req, res, next).catch(next);
  };
}

// ---- Employee Routes ----

/**
 * POST /api/employees
 * Create a new employee
 */
router.post(
  "/employees",
  authGuard,
  asyncHandler(async (req: Request, res: Response) => {
    const input = createEmployeeSchema.parse(req.body);
    const employee = await employeeService.createEmployee(req.user!.companyId, input, req.user!.userId);
    res.status(201).json(employee);
  })
);

/**
 * GET /api/employees
 * List employees with filters
 */
router.get(
  "/employees",
  authGuard,
  asyncHandler(async (req: Request, res: Response) => {
    const filters = employeeFiltersSchema.parse(req.query);
    const result = await employeeService.listEmployees(req.user!.companyId, filters);
    res.json(result);
  })
);

/**
 * GET /api/employees/:id
 * Get employee by ID
 */
router.get(
  "/employees/:id",
  authGuard,
  asyncHandler(async (req: Request, res: Response) => {
    const employee = await employeeService.getEmployeeById(req.user!.companyId, req.params.id as string);
    res.json(employee);
  })
);

/**
 * PATCH /api/employees/:id
 * Update an employee
 */
router.patch(
  "/employees/:id",
  authGuard,
  asyncHandler(async (req: Request, res: Response) => {
    const input = updateEmployeeSchema.parse(req.body);
    const employee = await employeeService.updateEmployee(req.user!.companyId, req.params.id as string, input);
    res.json(employee);
  })
);

/**
 * DELETE /api/employees/:id
 * Soft-delete an employee
 */
router.delete(
  "/employees/:id",
  authGuard,
  asyncHandler(async (req: Request, res: Response) => {
    await employeeService.deleteEmployee(req.user!.companyId, req.params.id as string);
    res.json({ message: "Employee deleted" });
  })
);

// ---- HR Document Routes ----

/**
 * POST /api/hr/documents
 * Upload an HR document
 */
router.post(
  "/hr/documents",
  authGuard,
  asyncHandler(async (req: Request, res: Response) => {
    const input = createHrDocSchema.parse(req.body);
    const doc = await employeeService.createHrDocument(req.user!.companyId, input, req.user!.userId);
    res.status(201).json(doc);
  })
);

/**
 * GET /api/hr/documents
 * List HR documents (with optional filters)
 */
router.get(
  "/hr/documents",
  authGuard,
  asyncHandler(async (req: Request, res: Response) => {
    const { employeeId, documentType, expired } = req.query as any;
    const docs = await employeeService.listHrDocuments(req.user!.companyId, {
      employeeId: employeeId as string,
      documentType: documentType as string,
      expired: expired === "true" ? true : undefined,
    });
    res.json(docs);
  })
);

/**
 * GET /api/employees/:employeeId/documents
 * List HR documents for a specific employee
 */
router.get(
  "/employees/:employeeId/documents",
  authGuard,
  asyncHandler(async (req: Request, res: Response) => {
    const docs = await employeeService.listHrDocumentsByEmployee(req.user!.companyId, req.params.employeeId as string);
    res.json(docs);
  })
);

/**
 * GET /api/hr/documents/:id
 * Get a specific HR document
 */
router.get(
  "/hr/documents/:id",
  authGuard,
  asyncHandler(async (req: Request, res: Response) => {
    const doc = await employeeService.getHrDocumentById(req.user!.companyId, req.params.id as string);
    res.json(doc);
  })
);

/**
 * PATCH /api/hr/documents/:id
 * Update an HR document
 */
router.patch(
  "/hr/documents/:id",
  authGuard,
  asyncHandler(async (req: Request, res: Response) => {
    const input = updateHrDocSchema.parse(req.body);
    const doc = await employeeService.updateHrDocument(req.user!.companyId, req.params.id as string, input);
    res.json(doc);
  })
);

/**
 * DELETE /api/hr/documents/:id
 * Soft-delete an HR document
 */
router.delete(
  "/hr/documents/:id",
  authGuard,
  asyncHandler(async (req: Request, res: Response) => {
    await employeeService.deleteHrDocument(req.user!.companyId, req.params.id as string);
    res.json({ message: "HR document deleted" });
  })
);

export { router as employeeRouter };