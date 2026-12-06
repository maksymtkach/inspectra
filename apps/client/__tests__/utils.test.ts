/**
 * Unit tests for pure utility functions from core/utils/test-logic.ts
 * No Next.js runtime required — these are plain TypeScript functions.
 */
import {
  isChoiceQuestionType,
  supportsCorrectAnswers,
  isManualReviewQuestion,
  normalizeOptions,
  normalizeAnswerValue,
  isAnswerEmpty,
  encodeAnswerValue,
  decodeAnswerValue,
} from "../../core/utils/test-logic";
import { QUESTION_TYPES } from "../../core/constants";

describe("isChoiceQuestionType", () => {
  it("returns true for single-choice", () => {
    expect(isChoiceQuestionType(QUESTION_TYPES.SINGLE_CHOICE)).toBe(true);
  });

  it("returns true for multiple-choice", () => {
    expect(isChoiceQuestionType(QUESTION_TYPES.MULTIPLE_CHOICE)).toBe(true);
  });

  it("returns false for open-ended", () => {
    expect(isChoiceQuestionType(QUESTION_TYPES.OPEN_ENDED)).toBe(false);
  });

  it("returns false for scale", () => {
    expect(isChoiceQuestionType(QUESTION_TYPES.SCALE)).toBe(false);
  });
});

describe("supportsCorrectAnswers", () => {
  it("returns true for choice types", () => {
    expect(supportsCorrectAnswers(QUESTION_TYPES.SINGLE_CHOICE)).toBe(true);
    expect(supportsCorrectAnswers(QUESTION_TYPES.MULTIPLE_CHOICE)).toBe(true);
  });

  it("returns true for scale and short-text", () => {
    expect(supportsCorrectAnswers(QUESTION_TYPES.SCALE)).toBe(true);
    expect(supportsCorrectAnswers(QUESTION_TYPES.SHORT_TEXT)).toBe(true);
  });

  it("returns false for open-ended", () => {
    expect(supportsCorrectAnswers(QUESTION_TYPES.OPEN_ENDED)).toBe(false);
  });
});

describe("isManualReviewQuestion", () => {
  it("returns true only for open-ended", () => {
    expect(isManualReviewQuestion(QUESTION_TYPES.OPEN_ENDED)).toBe(true);
  });

  it("returns false for choice types", () => {
    expect(isManualReviewQuestion(QUESTION_TYPES.SINGLE_CHOICE)).toBe(false);
    expect(isManualReviewQuestion(QUESTION_TYPES.MULTIPLE_CHOICE)).toBe(false);
  });
});

describe("normalizeOptions", () => {
  it("trims whitespace from each option", () => {
    expect(normalizeOptions(["  yes  ", " no "])).toEqual(["yes", "no"]);
  });

  it("filters out empty strings", () => {
    expect(normalizeOptions(["valid", "", "   "])).toEqual(["valid"]);
  });

  it("returns empty array for all-empty input", () => {
    expect(normalizeOptions(["", "  "])).toEqual([]);
  });
});

describe("normalizeAnswerValue", () => {
  it("trims string answers", () => {
    expect(normalizeAnswerValue("  hello  ")).toBe("hello");
  });

  it("deduplicates and sorts array answers", () => {
    expect(normalizeAnswerValue(["b", "a", "b"])).toEqual(["a", "b"]);
  });

  it("filters empty strings from arrays", () => {
    expect(normalizeAnswerValue(["valid", "  ", ""])).toEqual(["valid"]);
  });
});

describe("isAnswerEmpty", () => {
  it("returns true for empty string", () => {
    expect(isAnswerEmpty("")).toBe(true);
    expect(isAnswerEmpty("   ")).toBe(true);
  });

  it("returns false for non-empty string", () => {
    expect(isAnswerEmpty("answer")).toBe(false);
  });

  it("returns true for empty array", () => {
    expect(isAnswerEmpty([])).toBe(true);
  });

  it("returns false for non-empty array", () => {
    expect(isAnswerEmpty(["a"])).toBe(false);
  });
});

describe("encodeAnswerValue / decodeAnswerValue roundtrip", () => {
  it("encodes and decodes string answers", () => {
    const encoded = encodeAnswerValue("  hello  ");
    const decoded = decodeAnswerValue(encoded, QUESTION_TYPES.SHORT_TEXT);
    expect(decoded).toBe("hello");
  });

  it("encodes and decodes multiple-choice arrays", () => {
    const original = ["b", "a"];
    const encoded = encodeAnswerValue(original);
    const decoded = decodeAnswerValue(encoded, QUESTION_TYPES.MULTIPLE_CHOICE);
    expect(decoded).toEqual(["a", "b"]);
  });

  it("decodes malformed JSON gracefully for multiple-choice", () => {
    const decoded = decodeAnswerValue("a,b,c", QUESTION_TYPES.MULTIPLE_CHOICE);
    expect(Array.isArray(decoded)).toBe(true);
    expect(decoded).toContain("a");
  });
});
