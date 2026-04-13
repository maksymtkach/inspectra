import type { Test, CreateTestRequest, TestSubmission, SubmitTestRequest } from "../../../../core/types";

export class TestService {
  async getAllTests(): Promise<Test[]> {
    // TODO: fetch from database
    return [];
  }

  async getTestById(testId: string): Promise<Test | null> {
    // TODO: fetch from database
    return null;
  }

  async createTest(request: CreateTestRequest): Promise<Test> {
    // TODO: persist to database
    const test: Test = {
      id: crypto.randomUUID(),
      title: request.title,
      description: request.description,
      ownerId: "stub-owner-id",
      questions: request.questions.map((question, index) => ({
        ...question,
        id: crypto.randomUUID(),
        testId: "stub-test-id",
        order: index,
      })),
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    return test;
  }

  async submitAnswers(testId: string, request: SubmitTestRequest): Promise<TestSubmission> {
    // TODO: persist answers, trigger AI detection for open-ended answers
    const submission: TestSubmission = {
      id: crypto.randomUUID(),
      testId,
      answers: request.answers.map((answer) => ({
        id: crypto.randomUUID(),
        submissionId: "stub-submission-id",
        questionId: answer.questionId,
        value: answer.value,
      })),
      submittedAt: new Date(),
    };
    return submission;
  }
}
