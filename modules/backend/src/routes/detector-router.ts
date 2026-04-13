import { Router, Request, Response } from "express";
import { AiDetectionService } from "../services/ai-detection-service";

const router = Router();
const aiDetectionService = new AiDetectionService();

// POST /detector
router.post("/", async (request: Request, response: Response) => {
  const { text } = request.body;
  if (!text || typeof text !== "string") {
    response.status(400).json({ error: "text field is required" });
    return;
  }
  const result = await aiDetectionService.detectText(text);
  response.status(200).json(result);
});

export { router as detectorRouter };
