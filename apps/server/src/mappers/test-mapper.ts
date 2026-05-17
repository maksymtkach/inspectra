import type { Answer, Question, QuestionTypingHistory, Test, TestSubmission } from "../../../../core/types";
import { MANUAL_REVIEW_STATUS, SUBMISSION_REVIEW_STATUS } from "../../../../core/constants";
import { decodeAnswerValue, isManualReviewQuestion } from "../../../../core/utils";

// ---------------------------------------------------------------------------
// Prisma record shapes (internal to backend)
// ---------------------------------------------------------------------------

export type PrismaQuestionRecord = {
  id: string;
  testId: string;
  text: string;
  type: string;
  options: string[];
  order: number;
  required: boolean;
  description: string;
  points: number;
  correctAnswers: string[];
};

export type PrismaAnswerRecord = {
  id: string;
  submissionId: string;
  questionId: string;
  value: string;
  aiProbability: number | null;
  aiLabel: string | null;
  aiDetectionDetails?: string | null;
  typingHistory?: string | null;
  isCorrect?: boolean | null;
  awardedPoints?: number | null;
  manualReviewStatus?: string | null;
  teacherFeedback?: string | null;
  reviewedAt?: Date | null;
  question: PrismaQuestionRecord;
};

export type PrismaSubmissionRecord = {
  id: string;
  testId: string;
  respondentId: string | null;
  startedAt: Date;
  submittedAt: Date;
  completionReason: string;
  score: number;
  maxScore: number;
  timeSpentSeconds: number | null;
  answers: PrismaAnswerRecord[];
};

// ---------------------------------------------------------------------------
// Mappers
// ---------------------------------------------------------------------------

export function mapPrismaQuestion(record: PrismaQuestionRecord): Question {
  return {
    id: record.id,
    testId: record.testId,
    text: record.text,
    type: record.type as Question["type"],
    options: record.options ?? [],
    order: record.order,
    required: record.required ?? true,
    description: record.description || undefined,
    points: record.points ?? 1,
    correctAnswers: record.correctAnswers?.length ? record.correctAnswers : undefined,
  };
}

export function mapPrismaTest(record: {
  id: string;
  title: string;
  description: string;
  ownerId: string;
  owner?: { name: string } | null;
  questions?: PrismaQuestionRecord[];
  shuffleQuestions?: boolean;
  timeLimit?: number | null;
  allowMultipleSubmissions?: boolean;
  strictModeEnabled?: boolean;
  isPublic?: boolean;
  createdAt: Date;
  updatedAt: Date;
  _count?: { submissions: number };
}): Test {
  return {
    id: record.id,
    title: record.title,
    description: record.description,
    ownerId: record.ownerId,
    ownerName: record.owner?.name,
    questions: (record.questions ?? []).map(mapPrismaQuestion),
    shuffleQuestions: record.shuffleQuestions ?? false,
    timeLimit: record.timeLimit ?? null,
    allowMultipleSubmissions: record.allowMultipleSubmissions ?? false,
    strictModeEnabled: record.strictModeEnabled ?? false,
    isPublic: record.isPublic ?? false,
    submissionCount: record._count?.submissions,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

/** Builds a minimal fallback detection result from flat DB columns when JSON details are absent */
function buildFallbackDetection(record: PrismaAnswerRecord) {
  return record.aiProbability !== null && record.aiLabel !== null
    ? {
        probability: record.aiProbability,
        label: record.aiLabel as "human" | "ai" | "uncertain",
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
    : undefined;
}

export function mapPrismaAnswer(record: PrismaAnswerRecord): Answer {
  const parsedDetection = record.aiDetectionDetails
    ? JSON.parse(record.aiDetectionDetails)
    : null;

  return {
    id: record.id,
    submissionId: record.submissionId,
    questionId: record.questionId,
    value: decodeAnswerValue(record.value, record.question.type as Question["type"]),
    typingHistory: record.typingHistory
      ? (JSON.parse(record.typingHistory) as QuestionTypingHistory)
      : undefined,
    aiDetectionResult: parsedDetection ?? buildFallbackDetection(record),
    isCorrect: record.isCorrect ?? undefined,
    awardedPoints: record.awardedPoints ?? undefined,
    maxPoints: record.question.points,
    manualReviewStatus:
      (record.manualReviewStatus as Answer["manualReviewStatus"]) ??
      (isManualReviewQuestion(record.question.type as Question["type"])
        ? MANUAL_REVIEW_STATUS.UNCHECKED
        : MANUAL_REVIEW_STATUS.NOT_REQUIRED),
    teacherFeedback: record.teacherFeedback ?? undefined,
    reviewedAt: record.reviewedAt ?? undefined,
  };
}

/** Computes the aggregated review state from a list of mapped answers */
function computeSubmissionReviewState(answers: Array<Pick<Answer, "manualReviewStatus">>) {
  const manualAnswers = answers.filter(
    (a) => a.manualReviewStatus !== MANUAL_REVIEW_STATUS.NOT_REQUIRED
  );
  const checkedCount = manualAnswers.filter(
    (a) => a.manualReviewStatus === MANUAL_REVIEW_STATUS.CHECKED
  ).length;
  const uncheckedCount = manualAnswers.filter(
    (a) => a.manualReviewStatus === MANUAL_REVIEW_STATUS.UNCHECKED
  ).length;

  if (manualAnswers.length === 0) {
    return {
      reviewStatus: SUBMISSION_REVIEW_STATUS.FULLY_CHECKED as TestSubmission["reviewStatus"],
      requiresManualReview: false,
      manualReviewProgress: { total: 0, checked: 0, unchecked: 0 },
    };
  }

  if (checkedCount === 0) {
    return {
      reviewStatus: SUBMISSION_REVIEW_STATUS.UNCHECKED as TestSubmission["reviewStatus"],
      requiresManualReview: true,
      manualReviewProgress: { total: manualAnswers.length, checked: checkedCount, unchecked: uncheckedCount },
    };
  }

  if (checkedCount < manualAnswers.length) {
    return {
      reviewStatus: SUBMISSION_REVIEW_STATUS.PARTIALLY_CHECKED as TestSubmission["reviewStatus"],
      requiresManualReview: true,
      manualReviewProgress: { total: manualAnswers.length, checked: checkedCount, unchecked: uncheckedCount },
    };
  }

  return {
    reviewStatus: SUBMISSION_REVIEW_STATUS.FULLY_CHECKED as TestSubmission["reviewStatus"],
    requiresManualReview: false,
    manualReviewProgress: { total: manualAnswers.length, checked: checkedCount, unchecked: 0 },
  };
}

export function mapPrismaSubmission(record: PrismaSubmissionRecord): TestSubmission {
  const answers = record.answers.map(mapPrismaAnswer);
  const reviewState = computeSubmissionReviewState(answers);

  return {
    id: record.id,
    testId: record.testId,
    respondentId: record.respondentId ?? undefined,
    answers,
    startedAt: record.startedAt,
    submittedAt: record.submittedAt,
    completionReason: record.completionReason as TestSubmission["completionReason"],
    score: record.score,
    maxScore: record.maxScore,
    timeSpentSeconds: record.timeSpentSeconds ?? undefined,
    reviewStatus: reviewState.reviewStatus,
    requiresManualReview: reviewState.requiresManualReview,
    manualReviewProgress: reviewState.manualReviewProgress,
  };
}
