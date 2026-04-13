import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";

const JWT_SECRET = process.env.JWT_SECRET ?? "dev-secret-change-in-production";

export interface AuthenticatedRequest extends Request {
  userId: string;
}

export function requireAuth(request: Request, response: Response, next: NextFunction): void {
  const authHeader = request.headers.authorization;

  if (!authHeader?.startsWith("Bearer ")) {
    response.status(401).json({ error: "Authorization header required" });
    return;
  }

  const token = authHeader.slice(7);

  try {
    const payload = jwt.verify(token, JWT_SECRET) as { userId: string };
    (request as AuthenticatedRequest).userId = payload.userId;
    next();
  } catch {
    response.status(401).json({ error: "Invalid or expired token" });
  }
}
