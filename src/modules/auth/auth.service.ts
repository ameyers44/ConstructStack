import { db } from "../../db/index.js";
import { users, refreshTokens } from "../../db/schema/users.js";
import { companies } from "../../db/schema/companies.js";
import { eq, and, isNull } from "drizzle-orm";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { v4 as uuidv4 } from "uuid";
import { env } from "../../config/env.js";
import { AppError } from "../../middleware/error-handler.js";

// ---- Types ----
export interface RegisterInput {
  companyName: string;
  companySlug: string;
  email: string;
  password: string;
  firstName: string;
  lastName: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

export interface AuthResponse {
  user: {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    role: string;
  };
  company: {
    id: string;
    name: string;
    slug: string;
  };
  tokens: TokenPair;
}

// ---- Service ----

function generateAccessToken(userId: string, companyId: string, role: string): string {
  return jwt.sign(
    { userId, companyId, role },
    env.JWT_SECRET,
    { expiresIn: env.JWT_ACCESS_EXPIRES_IN as any }
  );
}

async function generateRefreshToken(userId: string): Promise<string> {
  const token = uuidv4();
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + 7); // 7 days

  await db.insert(refreshTokens).values({
    userId,
    token,
    expiresAt,
  });

  return token;
}

export async function register(input: RegisterInput): Promise<AuthResponse> {
  // Check slug uniqueness
  const existingCompany = await db
    .select()
    .from(companies)
    .where(eq(companies.slug, input.companySlug))
    .limit(1);

  if (existingCompany.length > 0) {
    throw new AppError(409, "Company slug already exists");
  }

  // Check email uniqueness
  const existingUser = await db
    .select()
    .from(users)
    .where(eq(users.email, input.email))
    .limit(1);

  if (existingUser.length > 0) {
    throw new AppError(409, "Email already registered");
  }

  // Hash password
  const passwordHash = await bcrypt.hash(input.password, 12);

  // Create company and user in a transaction
  const companyId = uuidv4();
  const userId = uuidv4();

  await db.insert(companies).values({
    id: companyId,
    name: input.companyName,
    slug: input.companySlug,
  });

  await db.insert(users).values({
    id: userId,
    companyId,
    email: input.email,
    passwordHash,
    firstName: input.firstName,
    lastName: input.lastName,
    role: "admin",
  });

  // Generate tokens
  const accessToken = generateAccessToken(userId, companyId, "admin");
  const refreshToken = await generateRefreshToken(userId);

  return {
    user: { id: userId, email: input.email, firstName: input.firstName, lastName: input.lastName, role: "admin" },
    company: { id: companyId, name: input.companyName, slug: input.companySlug },
    tokens: { accessToken, refreshToken },
  };
}

export async function login(input: LoginInput): Promise<AuthResponse> {
  const userResult = await db
    .select()
    .from(users)
    .where(and(eq(users.email, input.email), eq(users.isActive, true)))
    .limit(1);

  if (userResult.length === 0) {
    throw new AppError(401, "Invalid email or password");
  }

  const user = userResult[0];

  const passwordValid = await bcrypt.compare(input.password, user.passwordHash);
  if (!passwordValid) {
    throw new AppError(401, "Invalid email or password");
  }

  // Update last login
  await db
    .update(users)
    .set({ lastLoginAt: new Date() })
    .where(eq(users.id, user.id));

  // Get company
  const companyResult = await db
    .select()
    .from(companies)
    .where(eq(companies.id, user.companyId))
    .limit(1);

  const company = companyResult[0];

  // Generate tokens
  const accessToken = generateAccessToken(user.id, user.companyId, user.role);
  const refreshToken = await generateRefreshToken(user.id);

  return {
    user: {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      role: user.role,
    },
    company: { id: company.id, name: company.name, slug: company.slug },
    tokens: { accessToken, refreshToken },
  };
}

export async function refreshAccessToken(refreshTokenStr: string): Promise<TokenPair> {
  const tokenResult = await db
    .select()
    .from(refreshTokens)
    .where(
      and(
        eq(refreshTokens.token, refreshTokenStr),
        isNull(refreshTokens.revokedAt)
      )
    )
    .limit(1);

  if (tokenResult.length === 0) {
    throw new AppError(401, "Invalid or revoked refresh token");
  }

  const tokenRecord = tokenResult[0];

  // Check expiry
  if (new Date() > tokenRecord.expiresAt) {
    throw new AppError(401, "Refresh token expired");
  }

  // Revoke old token (rotation)
  await db
    .update(refreshTokens)
    .set({ revokedAt: new Date() })
    .where(eq(refreshTokens.id, tokenRecord.id));

  // Get user
  const userResult = await db
    .select()
    .from(users)
    .where(eq(users.id, tokenRecord.userId))
    .limit(1);

  if (userResult.length === 0) {
    throw new AppError(401, "User not found");
  }

  const user = userResult[0];

  const accessToken = generateAccessToken(user.id, user.companyId, user.role);
  const newRefreshToken = await generateRefreshToken(user.id);

  return { accessToken, refreshToken: newRefreshToken };
}

export async function logout(refreshTokenStr: string): Promise<void> {
  await db
    .update(refreshTokens)
    .set({ revokedAt: new Date() })
    .where(eq(refreshTokens.token, refreshTokenStr));
}