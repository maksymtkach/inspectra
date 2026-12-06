"use client";

import type { QuestionTypingHistory, TestSubmission } from "@core/types";
import { COMPLETION_REASON, SUBMISSION_REVIEW_STATUS } from "@core/constants";

export interface ReviewDraft {
  awardedPoints: string;
  teacherFeedback: string;
}

export interface ReviewDraftMap {
  [answerId: string]: ReviewDraft;
}

export function formatDate(date: Date | string) {
  return new Date(date).toLocaleString("uk-UA", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatDuration(seconds?: number) {
  if (!seconds) return "—";
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(rest).padStart(2, "0")}`;
}

export function getCompletionBadgeLabel(submission: TestSubmission) {
  if (submission.completionReason === COMPLETION_REASON.TIME_EXPIRED) {
    return "час вичерпано";
  }
  if (submission.completionReason === COMPLETION_REASON.STRICT_EXIT) {
    return "строгий вихід";
  }
  return null;
}

export function getReviewStatusLabel(submission: TestSubmission) {
  if (submission.reviewStatus === SUBMISSION_REVIEW_STATUS.FULLY_CHECKED) {
    return "Повністю перевірено";
  }
  if (submission.reviewStatus === SUBMISSION_REVIEW_STATUS.PARTIALLY_CHECKED) {
    return "Частково перевірено";
  }
  return "Неперевірено";
}

export function getScoreColor(submission: TestSubmission) {
  const scoreRatio =
    submission.maxScore > 0 ? submission.score / submission.maxScore : 0;
  if (scoreRatio >= 0.75) return "text-green-600";
  if (scoreRatio >= 0.5) return "text-yellow-600";
  return "text-red-600";
}

export function typingStats(history: QuestionTypingHistory) {
  const pasteEvents = history.events.filter((event) => event.type === "paste");
  const deleteEvents = history.events.filter((event) => event.type === "delete");
  const typeEvents = history.events.filter((event) => event.type === "type");
  const pasteChars = pasteEvents.reduce((sum, event) => sum + event.delta, 0);
  const totalAddedChars = history.events
    .filter((event) => event.delta > 0)
    .reduce((sum, event) => sum + event.delta, 0);
  const typedChars = typeEvents.reduce((sum, event) => sum + event.delta, 0);
  const typingMinutes = history.totalMs / 60000;

  return {
    pasteCount: pasteEvents.length,
    pasteRatio: totalAddedChars > 0 ? pasteChars / totalAddedChars : 0,
    deleteCount: deleteEvents.length,
    wpm: typingMinutes > 0 ? Math.round(typedChars / 5 / typingMinutes) : 0,
  };
}
