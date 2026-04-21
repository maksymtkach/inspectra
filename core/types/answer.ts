import type { AiDetectionResult } from "./ai-detection-result";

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
  value: string;
  aiDetectionResult?: AiDetectionResult;
  typingHistory?: QuestionTypingHistory;
}

export interface TestSubmission {
  id: string;
  testId: string;
  respondentId?: string;
  answers: Answer[];
  submittedAt: Date;
}

export interface SubmitTestRequest {
  testId: string;
  answers: { questionId: string; value: string; typingHistory?: QuestionTypingHistory }[];
}
