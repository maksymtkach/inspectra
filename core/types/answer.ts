import type { AiDetectionResult } from "./ai-detection-result";

export type AnswerValue = string | string[];
export type SubmissionCompletionReason = "manual" | "time-expired" | "strict-exit";
export type ManualReviewStatus = "not-required" | "unchecked" | "checked";
export type SubmissionReviewStatus = "fully-checked" | "partially-checked" | "unchecked";

export interface TypingEvent {
  t: number;              // ms since first event in this question
  type: "type" | "paste" | "delete";
  delta: number;          // chars added (positive) or removed (negative)
}

export interface QuestionTypingHistory {
  events: TypingEvent[];
  totalMs: number;        // ms from first to last event
}

export interface Answer {
  id: string;
  submissionId: string;
  questionId: string;
  value: AnswerValue;
  aiDetectionResult?: AiDetectionResult;
  typingHistory?: QuestionTypingHistory;
  isCorrect?: boolean;
  awardedPoints?: number;
  maxPoints?: number;
  manualReviewStatus: ManualReviewStatus;
  teacherFeedback?: string;
  reviewedAt?: Date;
}

export interface TestSubmission {
  id: string;
  testId: string;
  respondentId?: string;
  answers: Answer[];
  startedAt: Date;
  submittedAt: Date;
  completionReason: SubmissionCompletionReason;
  score: number;
  maxScore: number;
  timeSpentSeconds?: number;
  reviewStatus: SubmissionReviewStatus;
  requiresManualReview: boolean;
  manualReviewProgress: {
    total: number;
    checked: number;
    unchecked: number;
  };
}

export interface SubmitTestRequest {
  testId: string;
  startedAt: string;
  completionReason?: SubmissionCompletionReason;
  answers: { questionId: string; value: AnswerValue; typingHistory?: QuestionTypingHistory }[];
}

export interface ReviewAnswerRequest {
  awardedPoints: number;
  teacherFeedback?: string;
}
