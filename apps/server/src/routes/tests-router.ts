import { Router, Request, Response } from "express";
import { TestService } from "../services/test-service";
import { requireAuth, type AuthenticatedRequest } from "../middleware/auth-middleware";
import { optionalAuth } from "../middleware/optional-auth-middleware";
import { HTTP_STATUS, SERVICE_ERRORS } from "../constants";

const router = Router();
const testService = new TestService();

/** Maps known service error messages to the appropriate HTTP status code */
function resolveErrorStatus(message: string): number {
  if (message === SERVICE_ERRORS.FORBIDDEN) return HTTP_STATUS.FORBIDDEN;
  if (
    message === SERVICE_ERRORS.TEST_NOT_FOUND ||
    message === SERVICE_ERRORS.ANSWER_NOT_FOUND ||
    message === SERVICE_ERRORS.SUBMISSION_NOT_FOUND
  ) {
    return HTTP_STATUS.NOT_FOUND;
  }
  return HTTP_STATUS.BAD_REQUEST;
}

function sendError(response: Response, error: unknown, fallbackMessage: string): void {
  const message = error instanceof Error ? error.message : fallbackMessage;
  response.status(resolveErrorStatus(message)).json({ error: message });
}

// GET /tests — auth required, returns only the caller's tests
router.get("/", requireAuth, async (request: Request, response: Response) => {
  try {
    const { userId } = request as AuthenticatedRequest;
    const tests = await testService.getAllTestsForUser(userId);
    response.status(HTTP_STATUS.OK).json(tests);
  } catch {
    response.status(HTTP_STATUS.INTERNAL).json({ error: "Failed to fetch tests" });
  }
});

// POST /tests — auth required
router.post("/", requireAuth, async (request: Request, response: Response) => {
  try {
    const { userId } = request as AuthenticatedRequest;
    const test = await testService.createTest(request.body, userId);
    response.status(HTTP_STATUS.CREATED).json(test);
  } catch (error) {
    sendError(response, error, "Failed to create test");
  }
});

// GET /tests/all — public, returns all tests with owner info; supports ?q= search
router.get("/all", async (request: Request, response: Response) => {
  try {
    const q = typeof request.query.q === "string" && request.query.q.trim() ? request.query.q.trim() : undefined;
    const tests = await testService.getAllTests(q);
    response.status(HTTP_STATUS.OK).json(tests);
  } catch {
    response.status(HTTP_STATUS.INTERNAL).json({ error: "Failed to fetch tests" });
  }
});

// GET /tests/:id/my-submission — auth required, returns the caller's own submission for a test (or null)
router.get("/:id/my-submission", requireAuth, async (request: Request, response: Response) => {
  try {
    const { userId } = request as AuthenticatedRequest;
    const submission = await testService.getMySubmissionForTest(request.params.id, userId);
    response.status(HTTP_STATUS.OK).json(submission ?? null);
  } catch {
    response.status(HTTP_STATUS.INTERNAL).json({ error: "Failed to fetch submission" });
  }
});

// GET /tests/my-submissions — auth required, returns caller's own submissions
router.get("/my-submissions", requireAuth, async (request: Request, response: Response) => {
  try {
    const { userId } = request as AuthenticatedRequest;
    const submissions = await testService.getMySubmissions(userId);
    response.status(HTTP_STATUS.OK).json(submissions);
  } catch {
    response.status(HTTP_STATUS.INTERNAL).json({ error: "Failed to fetch submissions" });
  }
});

// GET /tests/:id — public (shareable link)
router.get("/:id", async (request: Request, response: Response) => {
  try {
    const test = await testService.getTestById(request.params.id);
    if (!test) {
      response.status(HTTP_STATUS.NOT_FOUND).json({ error: SERVICE_ERRORS.TEST_NOT_FOUND });
      return;
    }
    response.status(HTTP_STATUS.OK).json(test);
  } catch {
    response.status(HTTP_STATUS.INTERNAL).json({ error: "Failed to fetch test" });
  }
});

// PATCH /tests/:id — auth required, owner only
router.patch("/:id", requireAuth, async (request: Request, response: Response) => {
  try {
    const { userId } = request as AuthenticatedRequest;
    const test = await testService.updateTest(request.params.id, userId, request.body);
    response.status(HTTP_STATUS.OK).json(test);
  } catch (error) {
    sendError(response, error, "Failed to update test");
  }
});

// DELETE /tests/:id — auth required, owner only
router.delete("/:id", requireAuth, async (request: Request, response: Response) => {
  try {
    const { userId } = request as AuthenticatedRequest;
    await testService.deleteTest(request.params.id, userId);
    response.status(HTTP_STATUS.NO_CONTENT).send();
  } catch (error) {
    sendError(response, error, "Failed to delete test");
  }
});

// GET /tests/:id/submissions — auth required, owner only
router.get("/:id/submissions", requireAuth, async (request: Request, response: Response) => {
  try {
    const { userId } = request as AuthenticatedRequest;
    const data = await testService.getTestSubmissions(request.params.id, userId);
    response.status(HTTP_STATUS.OK).json(data);
  } catch (error) {
    sendError(response, error, "Failed to fetch submissions");
  }
});

// PATCH /tests/:id/submissions/:submissionId/answers/:answerId/review — auth required, owner only
router.patch(
  "/:id/submissions/:submissionId/answers/:answerId/review",
  requireAuth,
  async (request: Request, response: Response) => {
    try {
      const { userId } = request as AuthenticatedRequest;
      const { id, submissionId, answerId } = request.params;
      const submission = await testService.reviewSubmissionAnswer(id, submissionId, answerId, userId, request.body);
      response.status(HTTP_STATUS.OK).json(submission);
    } catch (error) {
      sendError(response, error, "Failed to review answer");
    }
  }
);

// POST /tests/:id/submit — public, attaches respondent ID if authenticated
router.post("/:id/submit", optionalAuth, async (request: Request, response: Response) => {
  try {
    const respondentId = (request as AuthenticatedRequest).userId;
    const submission = await testService.submitAnswers(request.params.id, request.body, respondentId);
    response.status(HTTP_STATUS.CREATED).json(submission);
  } catch (error) {
    sendError(response, error, "Submission failed");
  }
});

export { router as testsRouter };
