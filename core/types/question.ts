import type { QuestionType } from "./test";

export interface Question {
  id: string;
  testId: string;
  text: string;
  type: QuestionType;
  options?: string[];
  order: number;
  required: boolean;
  description?: string;
  points: number;
  correctAnswers?: string[];
}
