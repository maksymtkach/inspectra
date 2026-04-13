import { Router, Request, Response } from "express";
import { AuthService } from "../services/auth-service";

const router = Router();
const authService = new AuthService();

router.post("/register", async (request: Request, response: Response) => {
  try {
    const { email, name, password } = request.body;
    const user = await authService.register({ email, name, password });
    response.status(201).json(user);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Registration failed";
    response.status(400).json({ error: message });
  }
});

router.post("/login", async (request: Request, response: Response) => {
  try {
    const { email, password } = request.body;
    const token = await authService.login({ email, password });
    response.status(200).json(token);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Login failed";
    response.status(401).json({ error: message });
  }
});

export { router as authRouter };
