import { Router, Request, Response } from "express";
import { TestService } from "../services/test-service";
import { requireAuth, AuthenticatedRequest } from "../middleware/auth-middleware";

const router = Router();
const testService = new TestService();

// GET /tests — requires auth, returns only the user's own tests
router.get("/", requireAuth, async (request: Request, response: Response) => {
  try {
    const userId = (request as AuthenticatedRequest).userId;
    const tests = await testService.getAllTestsForUser(userId);
    response.status(200).json(tests);
  } catch (error) {
    response.status(500).json({ error: "Failed to fetch tests" });
  }
});

// POST /tests — requires auth
router.post("/", requireAuth, async (request: Request, response: Response) => {
  try {
    const userId = (request as AuthenticatedRequest).userId;
    const test = await testService.createTest(request.body, userId);
    response.status(201).json(test);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to create test";
    response.status(400).json({ error: message });
  }
});

// GET /tests/:id — public (share test link)
router.get("/:id", async (request: Request, response: Response) => {
  try {
    const test = await testService.getTestById(request.params.id);
    if (!test) {
      response.status(404).json({ error: "Test not found" });
      return;
    }
    response.status(200).json(test);
  } catch (error) {
    response.status(500).json({ error: "Failed to fetch test" });
  }
});

// POST /tests/:id/submit — public (anyone with the link can submit)
router.post("/:id/submit", async (request: Request, response: Response) => {
  try {
    // Attach respondent ID if authenticated
    let respondentId: string | undefined;
    const authHeader = request.headers.authorization;
    if (authHeader?.startsWith("Bearer ")) {
      try {
        const jwt = await import("jsonwebtoken");
        const secret = process.env.JWT_SECRET ?? "dev-secret-change-in-production";
        const payload = jwt.default.verify(authHeader.slice(7), secret) as { userId: string };
        respondentId = payload.userId;
      } catch {
        // Unauthenticated submission is allowed
      }
    }

    const submission = await testService.submitAnswers(request.params.id, request.body, respondentId);
    response.status(201).json(submission);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Submission failed";
    response.status(400).json({ error: message });
  }
});

export { router as testsRouter };
