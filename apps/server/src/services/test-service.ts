import type {
  CreateTestRequest,
  Question,
  ReviewAnswerRequest,
  SubmitTestRequest,
  Test,
  TestSubmission,
  UpdateTestRequest,
} from "../../../../core/types";
import {
  calculateAwardedPoints,
  encodeAnswerValue,
  isAnswerEmpty,
  isManualReviewQuestion,
} from "../../../../core/utils";
import { COMPLETION_REASON, MANUAL_REVIEW_STATUS, QUESTION_TYPES } from "../../../../core/constants";
import { prismaClient } from "../lib/prisma-client";
import { SERVICE_ERRORS } from "../constants";
import {
  mapPrismaSubmission,
  mapPrismaTest,
  type PrismaAnswerRecord,
  type PrismaQuestionRecord,
} from "../mappers/test-mapper";
import {
  normalizeQuestionInput,
  normalizeSubmissionValue,
  validateCreateTestRequest,
  validateManualReviewEligibility,
} from "../validators/test-validator";
import { AiDetectionService } from "./ai-detection-service";

const aiDetectionService = new AiDetectionService();

export class TestService {
  /** Returns all public tests, optionally filtered by search query */
  async getAllTests(q?: string): Promise<Test[]> {
    const where: Record<string, unknown> = { isPublic: true };
    if (q) {
      where.OR = [
        { title: { contains: q, mode: "insensitive" as const } },
        { description: { contains: q, mode: "insensitive" as const } },
        { owner: { name: { contains: q, mode: "insensitive" as const } } },
      ];
    }

    const tests = await prismaClient.test.findMany({
      where,
      include: {
        owner: { select: { name: true } },
        questions: { orderBy: { order: "asc" } },
        _count: { select: { submissions: true } },
      },
      orderBy: { createdAt: "desc" },
    });
    return tests.map(mapPrismaTest);
  }

  /** Returns all tests owned by the given user */
  async getAllTestsForUser(userId: string): Promise<Test[]> {
    const tests = await prismaClient.test.findMany({
      where: { ownerId: userId },
      include: {
        owner: { select: { name: true } },
        questions: { orderBy: { order: "asc" } },
        _count: { select: { submissions: true } },
      },
      orderBy: { createdAt: "desc" },
    });
    return tests.map(mapPrismaTest);
  }

  /** Returns a test by ID (public; no ownership check) */
  async getTestById(testId: string): Promise<Test | null> {
    const test = await prismaClient.test.findUnique({
      where: { id: testId },
      include: {
        owner: { select: { name: true } },
        questions: { orderBy: { order: "asc" } },
      },
    });
    if (!test) return null;
    return mapPrismaTest({ ...test, _count: undefined });
  }

  /** Creates a new test with its questions. Validates input before persisting. */
  async createTest(request: CreateTestRequest, ownerId: string): Promise<Test> {
    validateCreateTestRequest(request);

    const normalizedQuestions = request.questions.map((question, index) =>
      normalizeQuestionInput(question, index)
    );

    const test = await prismaClient.test.create({
      data: {
        title: request.title.trim(),
        description: request.description?.trim() ?? "",
        ownerId,
        shuffleQuestions: request.shuffleQuestions ?? false,
        timeLimit: request.timeLimit ?? null,
        allowMultipleSubmissions: request.allowMultipleSubmissions ?? false,
        strictModeEnabled: request.strictModeEnabled ?? false,
        isPublic: request.isPublic ?? false,
        questions: { create: normalizedQuestions },
      } as never,
      include: { questions: { orderBy: { order: "asc" } } },
    });

    return mapPrismaTest({ ...test, _count: undefined });
  }

  /** Updates mutable test fields. Only the owner may update. */
  async updateTest(testId: string, ownerId: string, request: UpdateTestRequest): Promise<Test> {
    const existing = await prismaClient.test.findUnique({ where: { id: testId } });
    if (!existing) throw new Error(SERVICE_ERRORS.TEST_NOT_FOUND);
    if (existing.ownerId !== ownerId) throw new Error(SERVICE_ERRORS.FORBIDDEN);

    const test = await prismaClient.test.update({
      where: { id: testId },
      data: {
        ...(request.title !== undefined && { title: request.title.trim() }),
        ...(request.description !== undefined && { description: request.description.trim() }),
        ...(request.shuffleQuestions !== undefined && { shuffleQuestions: request.shuffleQuestions }),
        ...(request.timeLimit !== undefined && { timeLimit: request.timeLimit }),
        ...(request.allowMultipleSubmissions !== undefined && { allowMultipleSubmissions: request.allowMultipleSubmissions }),
        ...(request.strictModeEnabled !== undefined && { strictModeEnabled: request.strictModeEnabled }),
        ...(request.isPublic !== undefined && { isPublic: request.isPublic }),
      } as never,
      include: {
        questions: { orderBy: { order: "asc" } },
        _count: { select: { submissions: true } },
      },
    });

    return mapPrismaTest(test);
  }

  /** Deletes a test and all its related data in a single transaction. Owner-only. */
  async deleteTest(testId: string, ownerId: string): Promise<void> {
    const existing = await prismaClient.test.findUnique({ where: { id: testId } });
    if (!existing) throw new Error(SERVICE_ERRORS.TEST_NOT_FOUND);
    if (existing.ownerId !== ownerId) throw new Error(SERVICE_ERRORS.FORBIDDEN);

    await prismaClient.$transaction([
      prismaClient.answer.deleteMany({ where: { submission: { testId } } }),
      prismaClient.testSubmission.deleteMany({ where: { testId } }),
      prismaClient.question.deleteMany({ where: { testId } }),
      prismaClient.test.delete({ where: { id: testId } }),
    ]);
  }

  /** Returns a test together with all its submissions. Owner-only. */
  async getTestSubmissions(testId: string, ownerId: string) {
    const test = await prismaClient.test.findUnique({
      where: { id: testId },
      include: { questions: { orderBy: { order: "asc" } } },
    });
    if (!test) throw new Error(SERVICE_ERRORS.TEST_NOT_FOUND);
    if (test.ownerId !== ownerId) throw new Error(SERVICE_ERRORS.FORBIDDEN);

    const submissions = await prismaClient.testSubmission.findMany({
      where: { testId },
      include: { answers: { include: { question: true } } },
      orderBy: { submittedAt: "desc" },
    });

    return {
      test: mapPrismaTest({ ...test, _count: undefined }),
      submissions: submissions.map((s) =>
        mapPrismaSubmission({ ...s, answers: s.answers as PrismaAnswerRecord[] })
      ),
    };
  }

  /** Returns the user's own submission for a specific test, or null if none */
  async getMySubmissionForTest(testId: string, userId: string) {
    const submission = await prismaClient.testSubmission.findFirst({
      where: { testId, respondentId: userId },
      include: { answers: { include: { question: true } } },
      orderBy: { submittedAt: "desc" },
    });
    if (!submission) return null;
    return mapPrismaSubmission({ ...submission, answers: submission.answers as PrismaAnswerRecord[] });
  }

  /** Returns all submissions made by the given user (student view), newest first */
  async getMySubmissions(userId: string) {
    const submissions = await prismaClient.testSubmission.findMany({
      where: { respondentId: userId },
      include: {
        answers: { include: { question: true } },
        test: { select: { id: true, title: true } },
      },
      orderBy: { submittedAt: "desc" },
    });

    return submissions.map((s) => ({
      ...mapPrismaSubmission({ ...s, answers: s.answers as PrismaAnswerRecord[] }),
      testTitle: s.test.title,
    }));
  }

  /**
   * Validates, scores and persists a full test submission.
   * Runs AI detection on open-ended answers. Accepts anonymous submissions.
   */
  async submitAnswers(
    testId: string,
    request: SubmitTestRequest,
    respondentId?: string
  ): Promise<TestSubmission> {
    const test = await prismaClient.test.findUnique({
      where: { id: testId },
      include: { questions: { orderBy: { order: "asc" } } },
    });
    if (!test) throw new Error(SERVICE_ERRORS.TEST_NOT_FOUND);

    if (!test.allowMultipleSubmissions && respondentId) {
      const existing = await prismaClient.testSubmission.findFirst({
        where: { testId, respondentId },
        select: { id: true },
      });
      if (existing) throw new Error(SERVICE_ERRORS.ALREADY_SUBMITTED);
    }

    const startedAt = new Date(request.startedAt);
    if (Number.isNaN(startedAt.getTime())) throw new Error("Invalid test session start time");

    const submittedAt = new Date();
    const elapsedSeconds = Math.max(
      0,
      Math.floor((submittedAt.getTime() - startedAt.getTime()) / 1000)
    );
    const timeLimitSeconds = test.timeLimit ? test.timeLimit * 60 : null;
    const completionReason: TestSubmission["completionReason"] =
      (timeLimitSeconds !== null && elapsedSeconds >= timeLimitSeconds) ||
      request.completionReason === COMPLETION_REASON.TIME_EXPIRED
        ? COMPLETION_REASON.TIME_EXPIRED
        : request.completionReason === COMPLETION_REASON.STRICT_EXIT
        ? COMPLETION_REASON.STRICT_EXIT
        : COMPLETION_REASON.MANUAL;

    const questionMap = new Map(
      test.questions.map((q) => [q.id, q as PrismaQuestionRecord])
    );
    const answersByQuestionId = new Map(request.answers.map((a) => [a.questionId, a]));

    // Validate required answers (only enforced for manual submissions, not time-expired)
    if (completionReason === COMPLETION_REASON.MANUAL) {
      for (const question of test.questions) {
        const incoming = answersByQuestionId.get(question.id);
        const value = incoming
          ? normalizeSubmissionValue(question as PrismaQuestionRecord, incoming.value)
          : question.type === QUESTION_TYPES.MULTIPLE_CHOICE ? [] : "";

        if (question.required && isAnswerEmpty(value)) {
          throw new Error(`Question "${question.text}" is required`);
        }
      }
    }

    let score = 0;
    let maxScore = 0;

    const answersToCreate = await Promise.all(
      request.answers.map(async (incoming) => {
        const question = questionMap.get(incoming.questionId);
        if (!question) throw new Error(SERVICE_ERRORS.UNKNOWN_QUESTION);

        const normalizedValue = normalizeSubmissionValue(question, incoming.value);
        const needsManualReview = isManualReviewQuestion(question.type as Question["type"]);

        const { isCorrect, awardedPoints, maxScore: questionMax } = needsManualReview
          ? { isCorrect: undefined, awardedPoints: 0, maxScore: question.points }
          : calculateAwardedPoints(
              { type: question.type as Question["type"], points: question.points, correctAnswers: question.correctAnswers },
              normalizedValue
            );

        score += awardedPoints;
        maxScore += questionMax;

        const textValue = Array.isArray(normalizedValue) ? normalizedValue.join(", ") : normalizedValue;
        const shouldDetect = question.type === QUESTION_TYPES.OPEN_ENDED && textValue.trim().length > 0;

        const detection = shouldDetect ? await aiDetectionService.detectText(textValue) : null;

        return {
          questionId: incoming.questionId,
          value: encodeAnswerValue(normalizedValue),
          typingHistory: incoming.typingHistory ? JSON.stringify(incoming.typingHistory) : null,
          aiProbability: detection?.probability ?? null,
          aiLabel: detection?.label ?? null,
          aiDetectionDetails: detection ? JSON.stringify(detection) : null,
          isCorrect,
          awardedPoints,
          manualReviewStatus: needsManualReview
            ? MANUAL_REVIEW_STATUS.UNCHECKED
            : MANUAL_REVIEW_STATUS.NOT_REQUIRED,
          teacherFeedback: null,
          reviewedAt: null,
        };
      })
    );

    const submission = await prismaClient.testSubmission.create({
      data: {
        testId,
        respondentId: respondentId ?? null,
        startedAt,
        submittedAt,
        completionReason,
        score,
        maxScore,
        timeSpentSeconds: elapsedSeconds,
        answers: { create: answersToCreate },
      },
      include: { answers: { include: { question: true } } },
    });

    return mapPrismaSubmission({
      ...submission,
      answers: submission.answers as PrismaAnswerRecord[],
    });
  }

  /**
   * Grades a single manual-review answer and recalculates the submission score.
   * Owner-only; answer must belong to the specified submission and test.
   */
  async reviewSubmissionAnswer(
    testId: string,
    submissionId: string,
    answerId: string,
    ownerId: string,
    request: ReviewAnswerRequest
  ): Promise<TestSubmission> {
    const test = await prismaClient.test.findUnique({
      where: { id: testId },
      select: { ownerId: true },
    });
    if (!test) throw new Error(SERVICE_ERRORS.TEST_NOT_FOUND);
    if (test.ownerId !== ownerId) throw new Error(SERVICE_ERRORS.FORBIDDEN);

    const answer = await prismaClient.answer.findUnique({
      where: { id: answerId },
      include: { question: true, submission: true },
    });

    if (!answer || answer.submissionId !== submissionId || answer.submission.testId !== testId) {
      throw new Error(SERVICE_ERRORS.ANSWER_NOT_FOUND);
    }

    validateManualReviewEligibility(answer.question.type);

    const clampedPoints = Math.max(
      0,
      Math.min(answer.question.points, Math.round(request.awardedPoints))
    );

    await prismaClient.answer.update({
      where: { id: answerId },
      data: {
        awardedPoints: clampedPoints,
        isCorrect: clampedPoints === answer.question.points,
        manualReviewStatus: MANUAL_REVIEW_STATUS.CHECKED,
        teacherFeedback: request.teacherFeedback?.trim() || null,
        reviewedAt: new Date(),
      } as never,
    });

    const updatedSubmission = await prismaClient.testSubmission.findUnique({
      where: { id: submissionId },
      include: { answers: { include: { question: true } } },
    });
    if (!updatedSubmission) throw new Error(SERVICE_ERRORS.SUBMISSION_NOT_FOUND);

    const recalculatedScore = updatedSubmission.answers.reduce(
      (sum, a) => sum + (a.awardedPoints ?? 0),
      0
    );
    const recalculatedMaxScore = updatedSubmission.answers.reduce(
      (sum, a) => sum + a.question.points,
      0
    );

    const finalSubmission = await prismaClient.testSubmission.update({
      where: { id: submissionId },
      data: { score: recalculatedScore, maxScore: recalculatedMaxScore },
      include: { answers: { include: { question: true } } },
    });

    return mapPrismaSubmission({
      ...finalSubmission,
      answers: finalSubmission.answers as PrismaAnswerRecord[],
    });
  }
}
