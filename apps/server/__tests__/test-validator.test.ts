/**
 * Unit tests for apps/server/src/validators/test-validator.ts
 * These are pure validation functions — no DB access required.
 */
import { QUESTION_TYPES } from "../../../core/constants";
import type { CreateTestRequest } from "../../../core/types";
import {
  normalizeQuestionInput,
  normalizeSubmissionValue,
  validateCreateTestRequest,
  validateManualReviewEligibility,
} from "../src/validators/test-validator";
import type { PrismaQuestionRecord } from "../src/mappers/test-mapper";

type QuestionInput = CreateTestRequest["questions"][number];

function q(overrides: Partial<QuestionInput> & { text: string; type: QuestionInput["type"]; points: number }): QuestionInput {
  return { order: 0, required: true, ...overrides };
}

// ─── normalizeQuestionInput — SCALE ───────────────────────────────────────────

describe("normalizeQuestionInput — SCALE", () => {
  it("parses a valid scale question", () => {
    const result = normalizeQuestionInput(
      q({ text: "Rate 1-5", type: QUESTION_TYPES.SCALE, options: ["1", "5"], correctAnswers: ["3"], points: 2 }),
      0
    );
    expect(result.type).toBe(QUESTION_TYPES.SCALE);
    expect(result.options).toEqual(["1", "5"]);
    expect(result.correctAnswers).toEqual(["3"]);
    expect(result.points).toBe(2);
  });

  it("throws for multiple correct answers on scale", () => {
    expect(() =>
      normalizeQuestionInput(
        q({ text: "Rate", type: QUESTION_TYPES.SCALE, options: ["1", "5"], correctAnswers: ["2", "3"], points: 1 }),
        0
      )
    ).toThrow(/scale question can have only one correct answer/);
  });

  it("throws when correct answer is outside scale range", () => {
    expect(() =>
      normalizeQuestionInput(
        q({ text: "Rate", type: QUESTION_TYPES.SCALE, options: ["1", "5"], correctAnswers: ["9"], points: 1 }),
        0
      )
    ).toThrow(/inside configured range/);
  });

  it("throws for missing text", () => {
    expect(() =>
      normalizeQuestionInput(q({ text: "  ", type: QUESTION_TYPES.SCALE, options: ["1", "5"], points: 1 }), 0)
    ).toThrow(/text is required/);
  });
});

// ─── normalizeQuestionInput — SINGLE_CHOICE ───────────────────────────────────

describe("normalizeQuestionInput — SINGLE_CHOICE", () => {
  it("parses a valid single-choice question", () => {
    const result = normalizeQuestionInput(
      q({ text: "Which is correct?", type: QUESTION_TYPES.SINGLE_CHOICE, options: ["A", "B", "C"], correctAnswers: ["A"], points: 1 }),
      0
    );
    expect(result.options).toEqual(["A", "B", "C"]);
    expect(result.correctAnswers).toEqual(["A"]);
  });

  it("throws when fewer than two options are provided", () => {
    expect(() =>
      normalizeQuestionInput(
        q({ text: "Q", type: QUESTION_TYPES.SINGLE_CHOICE, options: ["Only one"], correctAnswers: [], points: 1 }),
        0
      )
    ).toThrow(/at least two options/);
  });

  it("throws when options are not unique", () => {
    expect(() =>
      normalizeQuestionInput(
        q({ text: "Q", type: QUESTION_TYPES.SINGLE_CHOICE, options: ["A", "A"], correctAnswers: [], points: 1 }),
        0
      )
    ).toThrow(/unique/);
  });

  it("throws when correct answer is not in the options list", () => {
    expect(() =>
      normalizeQuestionInput(
        q({ text: "Q", type: QUESTION_TYPES.SINGLE_CHOICE, options: ["A", "B"], correctAnswers: ["X"], points: 1 }),
        0
      )
    ).toThrow(/must match available options/);
  });

  it("throws when more than one correct answer given for single-choice", () => {
    expect(() =>
      normalizeQuestionInput(
        q({ text: "Q", type: QUESTION_TYPES.SINGLE_CHOICE, options: ["A", "B"], correctAnswers: ["A", "B"], points: 1 }),
        0
      )
    ).toThrow(/single choice supports only one/);
  });
});

// ─── normalizeQuestionInput — open-ended ─────────────────────────────────────

describe("normalizeQuestionInput — open-ended", () => {
  it("returns empty options and correctAnswers for open-ended", () => {
    const result = normalizeQuestionInput(q({ text: "Describe.", type: QUESTION_TYPES.OPEN_ENDED, points: 5 }), 0);
    expect(result.options).toEqual([]);
    expect(result.correctAnswers).toEqual([]);
  });
});

// ─── normalizeQuestionInput — points normalisation ───────────────────────────

describe("normalizeQuestionInput — points normalisation", () => {
  it("clamps negative points to 0", () => {
    const result = normalizeQuestionInput(
      q({ text: "Q", type: QUESTION_TYPES.OPEN_ENDED, points: -3 }),
      0
    );
    expect(result.points).toBe(0);
  });

  it("rounds fractional points to nearest integer", () => {
    const result = normalizeQuestionInput(
      q({ text: "Q", type: QUESTION_TYPES.OPEN_ENDED, points: 2.7 }),
      0
    );
    expect(result.points).toBe(3);
  });
});

// ─── normalizeSubmissionValue ─────────────────────────────────────────────────

function makeQuestion(overrides: Partial<PrismaQuestionRecord> = {}): PrismaQuestionRecord {
  return {
    id: "q1",
    testId: "t1",
    text: "Question?",
    type: QUESTION_TYPES.SINGLE_CHOICE,
    options: ["A", "B", "C"],
    order: 0,
    required: true,
    description: "",
    points: 1,
    correctAnswers: ["A"],
    ...overrides,
  } as PrismaQuestionRecord;
}

describe("normalizeSubmissionValue — SINGLE_CHOICE", () => {
  it("accepts a valid single option", () => {
    const result = normalizeSubmissionValue(makeQuestion({ type: QUESTION_TYPES.SINGLE_CHOICE, options: ["A", "B"] }), "A");
    expect(result).toBe("A");
  });

  it("throws when an array is submitted for a single-choice question", () => {
    expect(() =>
      normalizeSubmissionValue(makeQuestion({ type: QUESTION_TYPES.SINGLE_CHOICE, options: ["A", "B"] }), ["A"])
    ).toThrow(/single selected option/);
  });

  it("throws for an option not in the question options", () => {
    expect(() =>
      normalizeSubmissionValue(makeQuestion({ type: QUESTION_TYPES.SINGLE_CHOICE, options: ["A", "B"] }), "Z")
    ).toThrow(/invalid answer option/);
  });
});

describe("normalizeSubmissionValue — MULTIPLE_CHOICE", () => {
  it("accepts a valid array of options", () => {
    const result = normalizeSubmissionValue(
      makeQuestion({ type: QUESTION_TYPES.MULTIPLE_CHOICE, options: ["A", "B", "C"] }),
      ["A", "B"]
    );
    expect(Array.isArray(result)).toBe(true);
  });

  it("throws when a scalar is submitted for multiple-choice", () => {
    expect(() =>
      normalizeSubmissionValue(makeQuestion({ type: QUESTION_TYPES.MULTIPLE_CHOICE, options: ["A", "B"] }), "A")
    ).toThrow(/multiple selected options/);
  });

  it("throws for options not in the question list", () => {
    expect(() =>
      normalizeSubmissionValue(makeQuestion({ type: QUESTION_TYPES.MULTIPLE_CHOICE, options: ["A", "B"] }), ["A", "Z"])
    ).toThrow(/invalid answer options/);
  });
});

describe("normalizeSubmissionValue — SCALE", () => {
  it("accepts a valid scale value", () => {
    const result = normalizeSubmissionValue(makeQuestion({ type: QUESTION_TYPES.SCALE, options: ["1", "5"] }), "3");
    expect(result).toBe("3");
  });

  it("throws when an array is submitted for scale", () => {
    expect(() =>
      normalizeSubmissionValue(makeQuestion({ type: QUESTION_TYPES.SCALE, options: ["1", "5"] }), ["3"])
    ).toThrow(/single scale value/);
  });

  it("throws for a value outside the scale range", () => {
    expect(() =>
      normalizeSubmissionValue(makeQuestion({ type: QUESTION_TYPES.SCALE, options: ["1", "5"] }), "9")
    ).toThrow(/invalid scale value/);
  });
});

// ─── validateCreateTestRequest ────────────────────────────────────────────────

describe("validateCreateTestRequest", () => {
  it("passes for a request with title and questions", () => {
    expect(() => validateCreateTestRequest({ title: "Test", questions: [{}] })).not.toThrow();
  });

  it("throws when title is blank", () => {
    expect(() => validateCreateTestRequest({ title: "   ", questions: [{}] })).toThrow(/title is required/);
  });

  it("throws when questions array is empty", () => {
    expect(() => validateCreateTestRequest({ title: "T", questions: [] })).toThrow(/At least one question/);
  });

  it("throws when questions is undefined", () => {
    expect(() => validateCreateTestRequest({ title: "T" })).toThrow(/At least one question/);
  });
});

// ─── validateManualReviewEligibility ─────────────────────────────────────────

describe("validateManualReviewEligibility", () => {
  it("does not throw for open-ended", () => {
    expect(() => validateManualReviewEligibility(QUESTION_TYPES.OPEN_ENDED)).not.toThrow();
  });

  it("does not throw for short-text (also manually reviewed)", () => {
    expect(() => validateManualReviewEligibility(QUESTION_TYPES.SHORT_TEXT)).not.toThrow();
  });

  it("throws for non-manual question types", () => {
    expect(() => validateManualReviewEligibility(QUESTION_TYPES.SINGLE_CHOICE)).toThrow(/does not require manual review/);
    expect(() => validateManualReviewEligibility(QUESTION_TYPES.SCALE)).toThrow(/does not require manual review/);
    expect(() => validateManualReviewEligibility(QUESTION_TYPES.MULTIPLE_CHOICE)).toThrow(/does not require manual review/);
  });
});
