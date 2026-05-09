import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { JWT_SECRET } from "../constants";
import type { AuthenticatedRequest } from "./auth-middleware";

/**
 * Like requireAuth but non-blocking: attaches userId if a valid token is
 * present, otherwise continues without one. Used for endpoints that accept
 * both authenticated and anonymous requests (e.g. test submission).
 */
export function optionalAuth(request: Request, _response: Response, next: NextFunction): void {
  const authHeader = request.headers.authorization;

  if (authHeader?.startsWith("Bearer ")) {
    try {
      const payload = jwt.verify(authHeader.slice(7), JWT_SECRET) as { userId: string };
      (request as AuthenticatedRequest).userId = payload.userId;
    } catch {
      // Token is present but invalid — treat as anonymous, do not block
    }
  }

  next();
}
