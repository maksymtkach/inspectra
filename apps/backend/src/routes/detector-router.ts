import { Router, Request, Response } from "express";
import { AiDetectionService } from "../services/ai-detection-service";

const router = Router();
const aiDetectionService = new AiDetectionService();

router.post("/", async (request: Request, response: Response) => {
  const { text } = request.body;

  if (!text || typeof text !== "string" || !text.trim()) {
    response.status(400).json({ error: "text field is required and must not be empty" });
    return;
  }

  try {
    const result = await aiDetectionService.detectText(text);
    response.status(200).json(result);
  } catch (error) {
    response.status(500).json({ error: "Detection failed" });
  }
});

export { router as detectorRouter };
