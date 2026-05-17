import { Router, Request, Response } from "express";
import { FlashcardService } from "../services/flashcard-service";
import { requireAuth, type AuthenticatedRequest } from "../middleware/auth-middleware";
import { HTTP_STATUS, SERVICE_ERRORS } from "../constants";

const router = Router();
const flashcardService = new FlashcardService();

function resolveErrorStatus(message: string): number {
  if (message === SERVICE_ERRORS.FORBIDDEN) return HTTP_STATUS.FORBIDDEN;
  if (message === SERVICE_ERRORS.FLASHCARD_SET_NOT_FOUND) return HTTP_STATUS.NOT_FOUND;
  return HTTP_STATUS.BAD_REQUEST;
}

function sendError(response: Response, error: unknown, fallbackMessage: string): void {
  const message = error instanceof Error ? error.message : fallbackMessage;
  response.status(resolveErrorStatus(message)).json({ error: message });
}

// GET /flashcard-sets/all — public, returns all sets with owner info; supports ?q= search
router.get("/all", async (request: Request, response: Response) => {
  try {
    const q = typeof request.query.q === "string" && request.query.q.trim() ? request.query.q.trim() : undefined;
    const sets = await flashcardService.getAllSets(q);
    response.status(HTTP_STATUS.OK).json(sets);
  } catch {
    response.status(HTTP_STATUS.INTERNAL).json({ error: "Failed to fetch flashcard sets" });
  }
});

// GET /flashcard-sets — auth required, returns user's own sets
router.get("/", requireAuth, async (request: Request, response: Response) => {
  try {
    const { userId } = request as AuthenticatedRequest;
    const sets = await flashcardService.getAllSetsForUser(userId);
    response.status(HTTP_STATUS.OK).json(sets);
  } catch {
    response.status(HTTP_STATUS.INTERNAL).json({ error: "Failed to fetch flashcard sets" });
  }
});

// POST /flashcard-sets — auth required
router.post("/", requireAuth, async (request: Request, response: Response) => {
  try {
    const { userId } = request as AuthenticatedRequest;
    const set = await flashcardService.createSet(request.body, userId);
    response.status(HTTP_STATUS.CREATED).json(set);
  } catch (error) {
    sendError(response, error, "Failed to create flashcard set");
  }
});

// GET /flashcard-sets/:id — auth required (any user can view)
router.get("/:id", requireAuth, async (request: Request, response: Response) => {
  try {
    const set = await flashcardService.getSetById(request.params.id);
    if (!set) {
      response.status(HTTP_STATUS.NOT_FOUND).json({ error: SERVICE_ERRORS.FLASHCARD_SET_NOT_FOUND });
      return;
    }
    response.status(HTTP_STATUS.OK).json(set);
  } catch {
    response.status(HTTP_STATUS.INTERNAL).json({ error: "Failed to fetch flashcard set" });
  }
});

// POST /flashcard-sets/:id/duplicate — auth required, owner only
router.post("/:id/duplicate", requireAuth, async (request: Request, response: Response) => {
  try {
    const { userId } = request as AuthenticatedRequest;
    const set = await flashcardService.duplicateSet(request.params.id, userId);
    response.status(HTTP_STATUS.CREATED).json(set);
  } catch (error) {
    sendError(response, error, "Failed to duplicate flashcard set");
  }
});

// PATCH /flashcard-sets/:id — auth required, owner only
router.patch("/:id", requireAuth, async (request: Request, response: Response) => {
  try {
    const { userId } = request as AuthenticatedRequest;
    const set = await flashcardService.updateSet(request.params.id, userId, request.body);
    response.status(HTTP_STATUS.OK).json(set);
  } catch (error) {
    sendError(response, error, "Failed to update flashcard set");
  }
});

// DELETE /flashcard-sets/:id — auth required, owner only
router.delete("/:id", requireAuth, async (request: Request, response: Response) => {
  try {
    const { userId } = request as AuthenticatedRequest;
    await flashcardService.deleteSet(request.params.id, userId);
    response.status(HTTP_STATUS.NO_CONTENT).send();
  } catch (error) {
    sendError(response, error, "Failed to delete flashcard set");
  }
});

export { router as flashcardsRouter };
