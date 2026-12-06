"use client";

import {
  AlignLeft,
  CircleDot,
  ListChecks,
  SlidersHorizontal,
  type LucideIcon,
} from "lucide-react";
import type { QuestionType } from "@core/types";
import { QUESTION_TYPES } from "@core/constants";
import { getScaleRange, isChoiceQuestionType, supportsCorrectAnswers } from "@core/utils";

export const BUILDER_DRAFT_STORAGE_KEY = "inspectra:test-builder:draft";
export const QUESTION_TYPE_ORDER: QuestionType[] = [
  QUESTION_TYPES.SINGLE_CHOICE,
  QUESTION_TYPES.MULTIPLE_CHOICE,
  QUESTION_TYPES.OPEN_ENDED,
  QUESTION_TYPES.SHORT_TEXT,
  QUESTION_TYPES.SCALE,
];

export const UNDERLINE_INPUT_CLASS =
  "border-0 border-b border-neutral-300 bg-transparent px-0 py-2 text-sm text-neutral-950 " +
  "placeholder:text-neutral-400 focus:border-teal-500 focus-visible:ring-0";

export const UNDERLINE_TEXTAREA_CLASS =
  "min-h-[72px] border-0 border-b border-neutral-300 bg-transparent px-0 py-2 text-sm text-neutral-950 " +
  "placeholder:text-neutral-400 focus:border-teal-500 focus-visible:ring-0 resize-y";

export interface QuestionDraft {
  draftId: string;
  text: string;
  type: QuestionType;
  options: string[];
  required: boolean;
  description: string;
  points: number;
  correctAnswers: string[];
  scaleMin: number;
  scaleMax: number;
}

export interface BuilderDraftPayload {
  title: string;
  description: string;
  questions: QuestionDraft[];
  shuffleQuestions: boolean;
  timeLimitEnabled: boolean;
  timeLimit: number;
  allowMultipleSubmissions: boolean;
  strictModeEnabled: boolean;
  isPublic: boolean;
  savedAt: string;
}

export interface ReviewSummary {
  totalQuestions: number;
  autoScoredQuestions: number;
  detectorQuestions: number;
  maxScore: number;
}

export function createDraftId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `draft-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function createEmptyQuestion(
  overrides: Partial<Omit<QuestionDraft, "draftId">> = {}
): QuestionDraft {
  return {
    draftId: createDraftId(),
    text: "",
    type: QUESTION_TYPES.SINGLE_CHOICE,
    options: ["", ""],
    required: true,
    description: "",
    points: 1,
    correctAnswers: [],
    scaleMin: 1,
    scaleMax: 5,
    ...overrides,
  };
}

export function cloneQuestion(question: QuestionDraft): QuestionDraft {
  return {
    ...question,
    draftId: createDraftId(),
    options: [...question.options],
    correctAnswers: [...question.correctAnswers],
  };
}

export function normalizeRestoredQuestion(
  question: Partial<QuestionDraft> | undefined
): QuestionDraft {
  const nextType = question?.type ?? QUESTION_TYPES.SINGLE_CHOICE;
  const nextOptions =
    question?.options && question.options.length > 0
      ? [...question.options]
      : isChoiceQuestionType(nextType)
        ? ["", ""]
        : [];

  return createEmptyQuestion({
    text: question?.text ?? "",
    type: nextType,
    options: isChoiceQuestionType(nextType)
      ? nextOptions.length >= 2
        ? nextOptions
        : ["", ""]
      : nextOptions,
    required: question?.required ?? true,
    description: question?.description ?? "",
    points: question?.points ?? 1,
    correctAnswers: question?.correctAnswers ? [...question.correctAnswers] : [],
    scaleMin: question?.scaleMin ?? 1,
    scaleMax: question?.scaleMax ?? 5,
  });
}

export function getQuestionOptions(question: QuestionDraft): string[] {
  if (question.type === QUESTION_TYPES.SCALE) {
    return getScaleRange({
      options: [String(question.scaleMin), String(question.scaleMax)],
    }).map(String);
  }
  return question.options;
}

export function getQuestionPreview(question: QuestionDraft): string {
  const text = question.text.trim();
  if (text) return text;
  if (question.type === QUESTION_TYPES.SCALE) return `Шкала ${question.scaleMin}-${question.scaleMax}`;
  return "Без тексту питання";
}

export function formatSavedAt(savedAt: string | null): string | null {
  if (!savedAt) return null;
  return new Intl.DateTimeFormat("uk-UA", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(savedAt));
}

export function validateBuilderState(title: string, questions: QuestionDraft[]) {
  if (!title.trim()) throw new Error("Вкажіть назву тесту");
  if (questions.length === 0) throw new Error("Додайте хоча б одне питання");

  questions.forEach((question, index) => {
    const questionNumber = index + 1;

    if (!question.text.trim()) {
      throw new Error(`Питання ${questionNumber}: заповніть текст питання`);
    }

    if (isChoiceQuestionType(question.type)) {
      const trimmed = question.options.map((option) => option.trim()).filter(Boolean);
      if (trimmed.length < 2) {
        throw new Error(
          `Питання ${questionNumber}: додайте щонайменше два варіанти відповіді`
        );
      }
      if (new Set(trimmed).size !== trimmed.length) {
        throw new Error(
          `Питання ${questionNumber}: варіанти відповіді мають бути унікальними`
        );
      }
      if (
        question.type === QUESTION_TYPES.SINGLE_CHOICE &&
        question.correctAnswers.length > 1
      ) {
        throw new Error(
          `Питання ${questionNumber}: для single choice можна вибрати лише одну правильну відповідь`
        );
      }
    }

    if (
      question.type === QUESTION_TYPES.SCALE &&
      question.scaleMax <= question.scaleMin
    ) {
      throw new Error(
        `Питання ${questionNumber}: максимальне значення шкали має бути більшим за мінімальне`
      );
    }
  });
}

export function getQuestionTypeMeta(type: QuestionType): {
  label: string;
  Icon: LucideIcon;
} {
  if (type === QUESTION_TYPES.SINGLE_CHOICE) {
    return { label: "Один варіант", Icon: CircleDot };
  }
  if (type === QUESTION_TYPES.MULTIPLE_CHOICE) {
    return { label: "Кілька варіантів", Icon: ListChecks };
  }
  if (type === QUESTION_TYPES.SCALE) {
    return { label: "Шкала", Icon: SlidersHorizontal };
  }
  return {
    label: type === QUESTION_TYPES.SHORT_TEXT ? "Короткий текст" : "Текст",
    Icon: AlignLeft,
  };
}

export function getQuestionValidation(question: QuestionDraft) {
  if (!question.text.trim()) {
    return { complete: false, message: "Немає тексту питання" };
  }

  if (isChoiceQuestionType(question.type)) {
    const filledOptions = question.options.map((option) => option.trim()).filter(Boolean);
    if (filledOptions.length < 2) {
      return { complete: false, message: "Потрібно щонайменше два варіанти" };
    }
    if (supportsCorrectAnswers(question.type) && question.correctAnswers.length === 0) {
      return { complete: false, message: "Не вибрано правильну відповідь" };
    }
  }

  if (question.type === QUESTION_TYPES.SCALE) {
    if (question.scaleMax <= question.scaleMin) {
      return { complete: false, message: "Некоректний діапазон шкали" };
    }
    if (question.correctAnswers.length === 0) {
      return { complete: false, message: "Не вибрано правильне значення" };
    }
  }

  return { complete: true, message: "Питання заповнено" };
}

export function buildReviewSummary(questions: QuestionDraft[]): ReviewSummary {
  return {
    totalQuestions: questions.length,
    autoScoredQuestions: questions.filter((question) =>
      supportsCorrectAnswers(question.type)
    ).length,
    detectorQuestions: questions.filter(
      (question) =>
        question.type === QUESTION_TYPES.OPEN_ENDED ||
        question.type === QUESTION_TYPES.SHORT_TEXT
    ).length,
    maxScore: questions.reduce((sum, question) => sum + Math.max(0, question.points), 0),
  };
}
