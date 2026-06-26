import { Router, Request, Response, NextFunction } from "express";
import { z } from "zod";
import * as authService from "./auth.service.js";
import { authGuard } from "../../middleware/auth.guard.js";

const router = Router();

// ---- Validation Schemas ----

const registerSchema = z.object({
  companyName: z.string().min(1).max(255),
  companySlug: z.string().min(2).max(100).regex(/^[a-z0-9-]+$/, "Slug must be lowercase alphanumeric with dashes"),
  email: z.string().email().max(255),
  password: z.string().min(8).max(128),
  firstName: z.string().min(1).max(100),
  lastName: z.string().min(1).max(100),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const refreshSchema = z.object({
  refreshToken: z.string().uuid(),
});

const logoutSchema = z.object({
  refreshToken: z.string().uuid(),
});

// ---- Route Handlers ----

// Rate limiting note: in production, wrap routes with express-rate-limit
// e.g., rateLimit({ windowMs: 15*60*1000, max: 5 }) on login/register

function asyncHandler(fn: (req: Request, res: Response, next: NextFunction) => Promise<any>) {
  return (req: Request, res: Response, next: NextFunction) => {
    fn(req, res, next).catch(next);
  };
}

/**
 * POST /api/auth/register
 * Create a new company + admin user in one request.
 */
router.post(
  "/register",
  asyncHandler(async (req: Request, res: Response) => {
    const input = registerSchema.parse(req.body);
    const result = await authService.register(input);
    res.status(201).json(result);
  })
);

/**
 * POST /api/auth/login
 * Authenticate with email + password, get JWT tokens.
 */
router.post(
  "/login",
  asyncHandler(async (req: Request, res: Response) => {
    const input = loginSchema.parse(req.body);
    const result = await authService.login(input);
    res.json(result);
  })
);

/**
 * POST /api/auth/refresh
 * Exchange a valid refresh token for a new token pair (rotation).
 */
router.post(
  "/refresh",
  asyncHandler(async (req: Request, res: Response) => {
    const { refreshToken } = refreshSchema.parse(req.body);
    const tokens = await authService.refreshAccessToken(refreshToken);
    res.json({ tokens });
  })
);

/**
 * POST /api/auth/logout
 * Revoke the refresh token (requires auth).
 */
router.post(
  "/logout",
  authGuard,
  asyncHandler(async (req: Request, res: Response) => {
    const { refreshToken } = logoutSchema.parse(req.body);
    await authService.logout(refreshToken);
    res.json({ message: "Logged out successfully" });
  })
);

/**
 * GET /api/auth/me
 * Get the currently authenticated user's profile.
 */
router.get(
  "/me",
  authGuard,
  asyncHandler(async (req: Request, res: Response) => {
    const { db } = await import("../../db/index.js");
    const { users } = await import("../../db/schema/users.js");
    const { eq } = await import("drizzle-orm");

    const userResult = await db
      .select()
      .from(users)
      .where(eq(users.id, req.user!.userId))
      .limit(1);

    if (userResult.length === 0) {
      res.status(404).json({ error: "User not found" });
      return;
    }

    const user = userResult[0];
    res.json({
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      role: user.role,
      companyId: user.companyId,
    });
  })
);

export { router as authRouter };