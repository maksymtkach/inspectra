import type { Test, CreateTestRequest, UpdateTestRequest, TestSubmission, SubmitTestRequest, Question } from "../../../../core/types";
import { prismaClient } from "../lib/prisma-client";
import { MlServiceAdapter } from "./ml-service-adapter";

const mlServiceAdapter = new MlServiceAdapter();

function mapPrismaQuestion(q: {
  id: string;
  testId: string;
  text: string;
  type: string;
  options: string[];
  order: number;
  required: boolean;
  description: string;
}): Question {
  return {
    id: q.id,
    testId: q.testId,
    text: q.text,
    type: q.type as Question["type"],
    options: q.options,
    order: q.order,
    required: q.required,
    description: q.description || undefined,
  };
}

function mapPrismaTest(test: {
  id: string;
  title: string;
  description: string;
  ownerId: string;
  shuffleQuestions: boolean;
  timeLimit: number | null;
  allowMultipleSubmissions: boolean;
  questions: {
    id: string;
    testId: string;
    text: string;
    type: string;
    options: string[];
    order: number;
    required: boolean;
    description: string;
  }[];
  createdAt: Date;
  updatedAt: Date;
  _count?: { submissions: number };
}): Test {
  return {
    id: test.id,
    title: test.title,
    description: test.description,
    ownerId: test.ownerId,
    questions: test.questions.map(mapPrismaQuestion),
    shuffleQuestions: test.shuffleQuestions,
    timeLimit: test.timeLimit,
    allowMultipleSubmissions: test.allowMultipleSubmissions,
    submissionCount: test._count?.submissions,
    createdAt: test.createdAt,
    updatedAt: test.updatedAt,
  };
}

export class TestService {
  async getAllTestsForUser(userId: string): Promise<Test[]> {
    const tests = await prismaClient.test.findMany({
      where: { ownerId: userId },
      include: {
        questions: { orderBy: { order: "asc" } },
        _count: { select: { submissions: true } },
      },
      orderBy: { createdAt: "desc" },
    });
    return tests.map(mapPrismaTest);
  }

  async getTestById(testId: string): Promise<Test | null> {
    const test = await prismaClient.test.findUnique({
      where: { id: testId },
      include: { questions: { orderBy: { order: "asc" } } },
    });
    if (!test) return null;
    return mapPrismaTest({ ...test, _count: undefined });
  }

  async createTest(request: CreateTestRequest, ownerId: string): Promise<Test> {
    const test = await prismaClient.test.create({
      data: {
        title: request.title,
        description: request.description ?? "",
        ownerId,
        shuffleQuestions: request.shuffleQuestions ?? false,
        timeLimit: request.timeLimit ?? null,
        allowMultipleSubmissions: request.allowMultipleSubmissions ?? false,
        questions: {
          create: request.questions.map((question, index) => ({
            text: question.text,
            type: question.type,
            options: question.options ?? [],
            order: index,
            required: question.required ?? true,
            description: question.description ?? "",
          })),
        },
      },
      include: { questions: { orderBy: { order: "asc" } } },
    });
    return mapPrismaTest({ ...test, _count: undefined });
  }

  async updateTest(testId: string, ownerId: string, request: UpdateTestRequest): Promise<Test> {
    const existing = await prismaClient.test.findUnique({ where: { id: testId } });
    if (!existing) throw new Error("Test not found");
    if (existing.ownerId !== ownerId) throw new Error("Forbidden");

    const test = await prismaClient.test.update({
      where: { id: testId },
      data: {
        ...(request.title !== undefined && { title: request.title }),
        ...(request.description !== undefined && { description: request.description }),
        ...(request.shuffleQuestions !== undefined && { shuffleQuestions: request.shuffleQuestions }),
        ...(request.timeLimit !== undefined && { timeLimit: request.timeLimit }),
        ...(request.allowMultipleSubmissions !== undefined && { allowMultipleSubmissions: request.allowMultipleSubmissions }),
      },
      include: {
        questions: { orderBy: { order: "asc" } },
        _count: { select: { submissions: true } },
      },
    });
    return mapPrismaTest(test);
  }

  async deleteTest(testId: string, ownerId: string): Promise<void> {
    const existing = await prismaClient.test.findUnique({ where: { id: testId } });
    if (!existing) throw new Error("Test not found");
    if (existing.ownerId !== ownerId) throw new Error("Forbidden");
    await prismaClient.test.delete({ where: { id: testId } });
  }

  async getTestSubmissions(testId: string, ownerId: string) {
    const test = await prismaClient.test.findUnique({
      where: { id: testId },
      include: { questions: { orderBy: { order: "asc" } } },
    });
    if (!test) throw new Error("Test not found");
    if (test.ownerId !== ownerId) throw new Error("Forbidden");

    const submissions = await prismaClient.testSubmission.findMany({
      where: { testId },
      include: { answers: true },
      orderBy: { submittedAt: "desc" },
    });

    return {
      test: mapPrismaTest({ ...test, _count: undefined }),
      submissions: submissions.map((sub) => ({
        id: sub.id,
        testId: sub.testId,
        respondentId: sub.respondentId ?? undefined,
        submittedAt: sub.submittedAt,
        answers: sub.answers.map((answer) => ({
          id: answer.id,
          submissionId: answer.submissionId,
          questionId: answer.questionId,
          value: answer.value,
          aiDetectionResult:
            answer.aiProbability !== null && answer.aiLabel !== null
              ? {
                  probability: answer.aiProbability,
                  label: answer.aiLabel as "human" | "ai" | "uncertain",
                  confidence: null,
                  explanation: null,
                  likelyFamily: null,
                  attribution: null,
                  perModel: null,
                  roberta: null,
                  warnings: null,
                  modelsConflict: null,
                  textQuality: null,
                  chunkAnalysis: null,
                  chunks: null,
                  analysis: null,
                }
              : undefined,
        })),
      })),
    };
  }

  async submitAnswers(testId: string, request: SubmitTestRequest, respondentId?: string): Promise<TestSubmission> {
    const test = await prismaClient.test.findUnique({
      where: { id: testId },
      include: { questions: true },
    });

    if (!test) {
      throw new Error("Test not found");
    }

    const questionMap = new Map(test.questions.map((q) => [q.id, q]));

    // Run AI detection for all open-ended answers in parallel
    const answersWithDetection = await Promise.all(
      request.answers.map(async (answer) => {
        const question = questionMap.get(answer.questionId);
        const isOpenEnded = question?.type === "open-ended";

        if (!isOpenEnded || !answer.value.trim()) {
          return { ...answer, aiProbability: null, aiLabel: null };
        }

        const detection = await mlServiceAdapter.detectText(answer.value);
        return {
          ...answer,
          aiProbability: detection.probability,
          aiLabel: detection.label,
        };
      })
    );

    const submission = await prismaClient.testSubmission.create({
      data: {
        testId,
        respondentId: respondentId ?? null,
        answers: {
          create: answersWithDetection.map((answer) => ({
            questionId: answer.questionId,
            value: answer.value,
            aiProbability: answer.aiProbability,
            aiLabel: answer.aiLabel,
          })),
        },
      },
      include: { answers: true },
    });

    return {
      id: submission.id,
      testId: submission.testId,
      respondentId: submission.respondentId ?? undefined,
      answers: submission.answers.map((answer) => ({
        id: answer.id,
        submissionId: answer.submissionId,
        questionId: answer.questionId,
        value: answer.value,
        aiDetectionResult:
          answer.aiProbability !== null && answer.aiLabel !== null
            ? {
                probability: answer.aiProbability,
                label: answer.aiLabel as "human" | "ai" | "uncertain",
                confidence: null,
                explanation: null,
                likelyFamily: null,
                attribution: null,
                perModel: null,
                roberta: null,
                warnings: null,
                modelsConflict: null,
                textQuality: null,
                chunkAnalysis: null,
                chunks: null,
                analysis: null,
              }
            : undefined,
      })),
      submittedAt: submission.submittedAt,
    };
  }
}
