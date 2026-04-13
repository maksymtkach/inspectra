import { Router, Request, Response } from "express";
import { TestService } from "../services/test-service";

const router = Router();
const testService = new TestService();

// GET /tests
router.get("/", async (_request: Request, response: Response) => {
  const tests = await testService.getAllTests();
  response.status(200).json(tests);
});

// POST /tests
router.post("/", async (request: Request, response: Response) => {
  const test = await testService.createTest(request.body);
  response.status(201).json(test);
});

// GET /tests/:id
router.get("/:id", async (request: Request, response: Response) => {
  const test = await testService.getTestById(request.params.id);
  if (!test) {
    response.status(404).json({ error: "Test not found" });
    return;
  }
  response.status(200).json(test);
});

// POST /tests/:id/submit
router.post("/:id/submit", async (request: Request, response: Response) => {
  const submission = await testService.submitAnswers(request.params.id, request.body);
  response.status(201).json(submission);
});

export { router as testsRouter };
