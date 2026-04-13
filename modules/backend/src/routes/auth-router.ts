import { Router, Request, Response } from "express";
import { AuthService } from "../services/auth-service";

const router = Router();
const authService = new AuthService();

// POST /auth/register
router.post("/register", async (request: Request, response: Response) => {
  const { email, name, password } = request.body;
  const result = await authService.register({ email, name, password });
  response.status(201).json(result);
});

// POST /auth/login
router.post("/login", async (request: Request, response: Response) => {
  const { email, password } = request.body;
  const result = await authService.login({ email, password });
  response.status(200).json(result);
});

export { router as authRouter };
