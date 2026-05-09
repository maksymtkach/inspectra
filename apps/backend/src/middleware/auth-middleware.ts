import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { HTTP_STATUS, JWT_SECRET } from "../constants";

export interface AuthenticatedRequest extends Request {
  userId: string;
}

/** Middleware that rejects requests without a valid Bearer token */
export function requireAuth(request: Request, response: Response, next: NextFunction): void {
  const authHeader = request.headers.authorization;

  if (!authHeader?.startsWith("Bearer ")) {
    response.status(HTTP_STATUS.UNAUTHORIZED).json({ error: "Authorization header required" });
    return;
  }

  try {
    const payload = jwt.verify(authHeader.slice(7), JWT_SECRET) as { userId: string };
    (request as AuthenticatedRequest).userId = payload.userId;
    next();
  } catch {
    response.status(HTTP_STATUS.UNAUTHORIZED).json({ error: "Invalid or expired token" });
  }
}
