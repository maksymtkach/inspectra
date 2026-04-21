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

// PATCH /tests/:id — requires auth, owner only
router.patch("/:id", requireAuth, async (request: Request, response: Response) => {
  try {
    const userId = (request as AuthenticatedRequest).userId;
    const test = await testService.updateTest(request.params.id, userId, request.body);
    response.status(200).json(test);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to update test";
    const status = message === "Forbidden" ? 403 : message === "Test not found" ? 404 : 400;
    response.status(status).json({ error: message });
  }
});

// DELETE /tests/:id — requires auth, owner only
router.delete("/:id", requireAuth, async (request: Request, response: Response) => {
  try {
    const userId = (request as AuthenticatedRequest).userId;
    await testService.deleteTest(request.params.id, userId);
    response.status(204).send();
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to delete test";
    const status = message === "Forbidden" ? 403 : message === "Test not found" ? 404 : 400;
    response.status(status).json({ error: message });
  }
});

// GET /tests/:id/submissions — requires auth, owner only
router.get("/:id/submissions", requireAuth, async (request: Request, response: Response) => {
  try {
    const userId = (request as AuthenticatedRequest).userId;
    const data = await testService.getTestSubmissions(request.params.id, userId);
    response.status(200).json(data);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to fetch submissions";
    const status = message === "Forbidden" ? 403 : message === "Test not found" ? 404 : 500;
    response.status(status).json({ error: message });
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
