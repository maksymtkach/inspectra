import type { AnswerValue, CreateTestRequest, Question } from "../../../../core/types";
import { QUESTION_TYPES } from "../../../../core/constants";
import {
  getScaleRange,
  isChoiceQuestionType,
  normalizeAnswerValue,
  normalizeOptions,
} from "../../../../core/utils";
import type { PrismaQuestionRecord } from "../mappers/test-mapper";

/**
 * Validates and normalises a single question from a CreateTestRequest.
 * Throws a descriptive Error if the input is invalid.
 */
export function normalizeQuestionInput(
  question: CreateTestRequest["questions"][number],
  order: number
) {
  const text = question.text.trim();
  if (!text) throw new Error(`Question ${order + 1}: text is required`);

  const points = Number.isFinite(question.points) ? Math.max(0, Math.round(question.points)) : 1;
  const description = question.description?.trim() ?? "";

  if (question.type === QUESTION_TYPES.SCALE) {
    const range = getScaleRange({ options: question.options ?? [] });
    const correctAnswers = (question.correctAnswers ?? []).map((v) => v.trim()).filter(Boolean);

    if (correctAnswers.length > 1) {
      throw new Error(`Question ${order + 1}: scale question can have only one correct answer`);
    }

    if (correctAnswers.length === 1 && !range.includes(Number(correctAnswers[0]))) {
      throw new Error(`Question ${order + 1}: correct scale answer must be inside configured range`);
    }

    return {
      text,
      type: question.type,
      options: [String(range[0]), String(range[range.length - 1])],
      order,
      required: question.required ?? true,
      description,
      points,
      correctAnswers,
    };
  }

  if (isChoiceQuestionType(question.type)) {
    const options = normalizeOptions(question.options ?? []);
    if (options.length < 2) {
      throw new Error(`Question ${order + 1}: choice questions require at least two options`);
    }

    if (new Set(options).size !== options.length) {
      throw new Error(`Question ${order + 1}: answer options must be unique`);
    }

    const correctAnswers = normalizeOptions(question.correctAnswers ?? []);
    const invalidCorrectAnswers = correctAnswers.filter((a) => !options.includes(a));
    if (invalidCorrectAnswers.length > 0) {
      throw new Error(`Question ${order + 1}: correct answers must match available options`);
    }

    if (question.type === QUESTION_TYPES.SINGLE_CHOICE && correctAnswers.length > 1) {
      throw new Error(`Question ${order + 1}: single choice supports only one correct answer`);
    }

    return { text, type: question.type, options, order, required: question.required ?? true, description, points, correctAnswers };
  }

  return { text, type: question.type, options: [], order, required: question.required ?? true, description, points, correctAnswers: [] };
}

/**
 * Validates an incoming answer value against the question's type and available options.
 * Returns the normalised value, or throws if the value is structurally invalid.
 */
export function normalizeSubmissionValue(
  question: PrismaQuestionRecord,
  value: AnswerValue
): AnswerValue {
  const normalized = normalizeAnswerValue(value);

  if (question.type === QUESTION_TYPES.SINGLE_CHOICE) {
    if (Array.isArray(normalized)) {
      throw new Error(`Question "${question.text}" expects a single selected option`);
    }
    if (normalized && !question.options.includes(normalized)) {
      throw new Error(`Question "${question.text}" contains an invalid answer option`);
    }
  }

  if (question.type === QUESTION_TYPES.MULTIPLE_CHOICE) {
    if (!Array.isArray(normalized)) {
      throw new Error(`Question "${question.text}" expects multiple selected options`);
    }
    const invalidOptions = normalized.filter((item) => !question.options.includes(item));
    if (invalidOptions.length > 0) {
      throw new Error(`Question "${question.text}" contains invalid answer options`);
    }
  }

  if (question.type === QUESTION_TYPES.SCALE) {
    if (Array.isArray(normalized)) {
      throw new Error(`Question "${question.text}" expects a single scale value`);
    }
    if (normalized) {
      const allowedValues = new Set(getScaleRange(question).map(String));
      if (!allowedValues.has(normalized)) {
        throw new Error(`Question "${question.text}" contains an invalid scale value`);
      }
    }
  }

  return normalized;
}

/** Validates test creation: title must be present, at least one question required */
export function validateCreateTestRequest(request: { title: string; questions?: unknown[] }) {
  if (!request.title.trim()) throw new Error("Test title is required");
  if (!request.questions?.length) throw new Error("At least one question is required");
}

/** Validates that the answer's question type supports manual review before grading */
export function validateManualReviewEligibility(questionType: string) {
  const manualTypes: string[] = [QUESTION_TYPES.OPEN_ENDED, QUESTION_TYPES.SHORT_TEXT];
  if (!manualTypes.includes(questionType)) {
    throw new Error("This answer does not require manual review");
  }
}
