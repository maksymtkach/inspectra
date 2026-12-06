"use client";

import type { AnswerValue, Question, Test, TestSubmission } from "@core/types";
import { COMPLETION_REASON, QUESTION_TYPES } from "@core/constants";

export type AnswerMap = Record<string, AnswerValue>;

export type MySubmission = TestSubmission & { testTitle: string };
export type TestsTab = "all" | "mine" | "submissions";

export function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function buildInitialAnswers(questions: Question[]): AnswerMap {
  return questions.reduce<AnswerMap>((result, question) => {
    result[question.id] = question.type === QUESTION_TYPES.MULTIPLE_CHOICE ? [] : "";
    return result;
  }, {});
}

export function formatDuration(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export function formatDate(date: Date | string) {
  return new Date(date).toLocaleDateString("uk-UA", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function pluralQuestions(n: number) {
  if (n === 1) return "1 питання";
  if (n >= 2 && n <= 4) return `${n} питання`;
  return `${n} питань`;
}

export function totalPoints(test: Test) {
  return test.questions.reduce((sum, q) => sum + q.points, 0);
}

export function getShareUrl(testId: string) {
  if (typeof window !== "undefined") return `${window.location.origin}/tests/${testId}`;
  return `/tests/${testId}`;
}

export function completionStatusLabel(reason: TestSubmission["completionReason"]): string {
  if (reason === COMPLETION_REASON.TIME_EXPIRED) return "Завершено за таймером";
  if (reason === COMPLETION_REASON.STRICT_EXIT) return "Сесію завершено при виході";
  return "Надіслано вручну";
}

export function reviewStatusLabel(status: TestSubmission["reviewStatus"]): string {
  if (status === "fully-checked") return "Повністю перевірено";
  if (status === "partially-checked") return "Частково перевірено";
  return "Очікує перевірки викладачем";
}
