import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";

export interface AuthUserClaims {
  id: string;
  email: string;
  displayName: string;
  provider: string;
  role: "user" | "admin";
  plan: "free" | "pro";
}

export interface AuthenticatedRequest extends Request {
  user?: AuthUserClaims;
  requestId?: string;
}

function parseBearerToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return null;
  }
  const token = authHeader.slice(7).trim();
  return token.length > 0 ? token : null;
}

export function verifyAccessToken(token: string): AuthUserClaims {
  const decoded = jwt.verify(token, env.JWT_SECRET) as jwt.JwtPayload;
  if (!decoded.sub || typeof decoded.sub !== "string") {
    throw new Error("Invalid token subject");
  }
  return {
    id: decoded.sub,
    email: (decoded.email as string) || "",
    displayName: (decoded.name as string) || "Voice User",
    provider: (decoded.provider as string) || "otp",
    role: decoded.role === "admin" ? "admin" : "user",
    plan: decoded.plan === "pro" ? "pro" : "free",
  };
}

export function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  const token = parseBearerToken(req);
  if (!token) {
    res.status(401).json({
      success: false,
      error: {
        code: "UNAUTHORIZED",
        message: "Authentication required",
      },
    });
    return;
  }

  try {
    req.user = verifyAccessToken(token);
    res.setHeader("Cache-Control", "private, no-store");
    next();
  } catch {
    res.status(401).json({
      success: false,
      error: {
        code: "TOKEN_INVALID",
        message: "Session expired or invalid",
      },
    });
  }
}

export function optionalAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  const token = parseBearerToken(req);
  if (!token) {
    next();
    return;
  }
  try {
    req.user = verifyAccessToken(token);
    res.setHeader("Cache-Control", "private, no-store");
    next();
  } catch {
    res.status(401).json({
      success: false,
      error: {
        code: "TOKEN_INVALID",
        message: "Session expired or invalid",
      },
    });
  }
}

export function requirePlan(requiredPlan: "pro") {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({
        success: false,
        error: { code: "UNAUTHORIZED", message: "Authentication required" },
      });
      return;
    }
    if (req.user.plan !== requiredPlan && req.user.role !== "admin") {
      res.status(403).json({
        success: false,
        error: {
          code: "PLAN_UPGRADE_REQUIRED",
          message: `This feature requires the ${requiredPlan} plan`,
        },
      });
      return;
    }
    next();
  };
}
