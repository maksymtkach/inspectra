import { requireEnv } from "../lib/env";

/** Standard HTTP status codes used across route handlers */
export const HTTP_STATUS = {
  OK: 200,
  CREATED: 201,
  NO_CONTENT: 204,
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  INTERNAL: 500,
} as const;

/**
 * Canonical error messages thrown by services.
 * Route handlers match these strings to decide the HTTP status code.
 */
export const SERVICE_ERRORS = {
  FORBIDDEN: "Forbidden",
  TEST_NOT_FOUND: "Test not found",
  ANSWER_NOT_FOUND: "Answer not found",
  SUBMISSION_NOT_FOUND: "Submission not found",
  ALREADY_SUBMITTED: "You have already submitted this test",
  ANSWER_NOT_MANUAL: "This answer does not require manual review",
  INVALID_SESSION_TIME: "Invalid test session start time",
  UNKNOWN_QUESTION: "Submission contains an unknown question",
  FLASHCARD_SET_NOT_FOUND: "Flashcard set not found",
} as const;

export const JWT_SECRET = requireEnv("JWT_SECRET");
export const JWT_EXPIRY = "7d";
export const BCRYPT_ROUNDS = 10;
export const MIN_PASSWORD_LENGTH = 8;
