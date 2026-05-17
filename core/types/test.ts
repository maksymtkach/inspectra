import type { Question } from "./question";

export type QuestionType = "multiple-choice" | "open-ended" | "single-choice" | "scale" | "short-text";

export interface Test {
  id: string;
  title: string;
  description: string;
  ownerId: string;
  ownerName?: string;
  questions: Question[];
  shuffleQuestions: boolean;
  timeLimit?: number | null;
  allowMultipleSubmissions: boolean;
  strictModeEnabled: boolean;
  isPublic: boolean;
  submissionCount?: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateTestRequest {
  title: string;
  description: string;
  questions: Omit<Question, "id" | "testId">[];
  shuffleQuestions?: boolean;
  timeLimit?: number | null;
  allowMultipleSubmissions?: boolean;
  strictModeEnabled?: boolean;
  isPublic?: boolean;
}

export interface UpdateTestRequest {
  title?: string;
  description?: string;
  shuffleQuestions?: boolean;
  timeLimit?: number | null;
  allowMultipleSubmissions?: boolean;
  strictModeEnabled?: boolean;
  isPublic?: boolean;
}
