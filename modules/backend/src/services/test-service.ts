import type { Test, CreateTestRequest, TestSubmission, SubmitTestRequest, Question } from "../../../../core/types";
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
}): Question {
  return {
    id: q.id,
    testId: q.testId,
    text: q.text,
    type: q.type as Question["type"],
    options: q.options,
    order: q.order,
  };
}

function mapPrismaTest(test: {
  id: string;
  title: string;
  description: string;
  ownerId: string;
  questions: {
    id: string;
    testId: string;
    text: string;
    type: string;
    options: string[];
    order: number;
  }[];
  createdAt: Date;
  updatedAt: Date;
}): Test {
  return {
    id: test.id,
    title: test.title,
    description: test.description,
    ownerId: test.ownerId,
    questions: test.questions.map(mapPrismaQuestion),
    createdAt: test.createdAt,
    updatedAt: test.updatedAt,
  };
}

export class TestService {
  async getAllTestsForUser(userId: string): Promise<Test[]> {
    const tests = await prismaClient.test.findMany({
      where: { ownerId: userId },
      include: { questions: { orderBy: { order: "asc" } } },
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
    return mapPrismaTest(test);
  }

  async createTest(request: CreateTestRequest, ownerId: string): Promise<Test> {
    const test = await prismaClient.test.create({
      data: {
        title: request.title,
        description: request.description ?? "",
        ownerId,
        questions: {
          create: request.questions.map((question, index) => ({
            text: question.text,
            type: question.type,
            options: question.options ?? [],
            order: index,
          })),
        },
      },
      include: { questions: { orderBy: { order: "asc" } } },
    });
    return mapPrismaTest(test);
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
