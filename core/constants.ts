/**
 * Runtime constants that mirror the union types in core/types.
 * Use these instead of raw string literals throughout the codebase.
 */

export const QUESTION_TYPES = {
  OPEN_ENDED: "open-ended",
  SHORT_TEXT: "short-text",
  SINGLE_CHOICE: "single-choice",
  MULTIPLE_CHOICE: "multiple-choice",
  SCALE: "scale",
} as const;

export const AI_LABELS = {
  AI: "ai",
  HUMAN: "human",
  UNCERTAIN: "uncertain",
} as const;

/** Per-answer manual review state */
export const MANUAL_REVIEW_STATUS = {
  NOT_REQUIRED: "not-required",
  UNCHECKED: "unchecked",
  CHECKED: "checked",
} as const;

/** Aggregated review state for a full submission */
export const SUBMISSION_REVIEW_STATUS = {
  UNCHECKED: "unchecked",
  PARTIALLY_CHECKED: "partially-checked",
  FULLY_CHECKED: "fully-checked",
} as const;

/** Why a test session ended */
export const COMPLETION_REASON = {
  MANUAL: "manual",
  TIME_EXPIRED: "time-expired",
  STRICT_EXIT: "strict-exit",
} as const;
