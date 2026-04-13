import type { AiDetectionResult } from "./ai-detection-result";

export interface Answer {
  id: string;
  submissionId: string;
  questionId: string;
  value: string;
  aiDetectionResult?: AiDetectionResult;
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
  answers: { questionId: string; value: string }[];
}
