import type { Question } from "./question";

export type QuestionType = "multiple-choice" | "open-ended" | "single-choice";

export interface Test {
  id: string;
  title: string;
  description: string;
  ownerId: string;
  questions: Question[];
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateTestRequest {
  title: string;
  description: string;
  questions: Omit<Question, "id" | "testId">[];
}
