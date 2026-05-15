import type { AnswerValue } from "../types/answer";
import type { Question } from "../types/question";
import type { QuestionType } from "../types/test";
import { QUESTION_TYPES } from "../constants";

export function isChoiceQuestionType(type: QuestionType): boolean {
  return type === QUESTION_TYPES.SINGLE_CHOICE || type === QUESTION_TYPES.MULTIPLE_CHOICE;
}

export function supportsCorrectAnswers(type: QuestionType): boolean {
  return isChoiceQuestionType(type) || type === QUESTION_TYPES.SCALE || type === QUESTION_TYPES.SHORT_TEXT;
}

/** Returns true for question types that require manual teacher review */
export function isManualReviewQuestion(type: QuestionType): boolean {
  return type === QUESTION_TYPES.OPEN_ENDED;
}

export function normalizeOptions(options: string[]): string[] {
  return options.map((option) => option.trim()).filter(Boolean);
}

export function normalizeAnswerValue(value: AnswerValue): AnswerValue {
  if (Array.isArray(value)) {
    return Array.from(new Set(value.map((item) => item.trim()).filter(Boolean))).sort((a, b) =>
      a.localeCompare(b)
    );
  }
  return value.trim();
}

export function isAnswerEmpty(value: AnswerValue): boolean {
  return Array.isArray(value) ? value.length === 0 : value.trim().length === 0;
}

/** Encodes an answer value for database storage (arrays become JSON strings) */
export function encodeAnswerValue(value: AnswerValue): string {
  const normalized = normalizeAnswerValue(value);
  return Array.isArray(normalized) ? JSON.stringify(normalized) : normalized;
}

/** Decodes a raw database string back to AnswerValue for the given question type */
export function decodeAnswerValue(rawValue: string, questionType: QuestionType): AnswerValue {
  if (questionType === QUESTION_TYPES.MULTIPLE_CHOICE) {
    if (!rawValue) return [];
    try {
      const parsed = JSON.parse(rawValue) as unknown;
      if (Array.isArray(parsed)) {
        return normalizeAnswerValue(
          parsed.filter((item): item is string => typeof item === "string")
        );
      }
    } catch {
      return normalizeAnswerValue(rawValue.split(","));
    }
  }
  return rawValue;
}

/** Generates the integer range for a scale question (options[0]=min, options[1]=max) */
export function getScaleRange(question: Pick<Question, "options">): number[] {
  const min = Number(question.options?.[0] ?? 1);
  const max = Number(question.options?.[1] ?? 5);
  if (!Number.isFinite(min) || !Number.isFinite(max) || min >= max) {
    return [1, 2, 3, 4, 5];
  }
  return Array.from({ length: max - min + 1 }, (_, index) => min + index);
}

export function calculateAwardedPoints(
  question: Pick<Question, "type" | "points" | "correctAnswers">,
  value: AnswerValue
) {
  if (!supportsCorrectAnswers(question.type) || !question.correctAnswers?.length) {
    return { isCorrect: undefined, awardedPoints: 0, maxScore: 0 };
  }

  const normalizedCorrect = normalizeAnswerValue(question.correctAnswers);
  const normalizedValue = normalizeAnswerValue(value);

  // Short-text uses case-insensitive comparison to be forgiving with capitalization
  const strEq = (a: string, b: string) =>
    question.type === QUESTION_TYPES.SHORT_TEXT
      ? a.toLowerCase() === b.toLowerCase()
      : a === b;

  const isCorrect =
    Array.isArray(normalizedCorrect) && Array.isArray(normalizedValue)
      ? normalizedCorrect.length === normalizedValue.length &&
        normalizedCorrect.every((answer, index) => strEq(answer, normalizedValue[index] as string))
      : typeof normalizedCorrect === "string" && typeof normalizedValue === "string"
        ? strEq(normalizedCorrect, normalizedValue)
        : normalizedCorrect === normalizedValue;

  return { isCorrect, awardedPoints: isCorrect ? question.points : 0, maxScore: question.points };
}
