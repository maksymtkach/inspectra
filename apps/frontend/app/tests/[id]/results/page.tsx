"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ApiClient } from "@/lib/api-client";
import { HUMAN_SIGNAL_LABELS } from "@/lib/constants";
import { isAuthenticated } from "@/lib/auth-token";
import { Badge, Button, Card, Input, Textarea } from "@/components/ui";
import type { Answer, Question, QuestionTypingHistory, Test, TestSubmission } from "@core/types";
import { COMPLETION_REASON, MANUAL_REVIEW_STATUS, SUBMISSION_REVIEW_STATUS } from "@core/constants";
import { isManualReviewQuestion } from "@core/utils";

interface ResultsData {
  test: Test;
  submissions: TestSubmission[];
}

interface ReviewDraftMap {
  [answerId: string]: { awardedPoints: string; teacherFeedback: string };
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function formatDate(date: Date | string) {
  return new Date(date).toLocaleString("uk-UA", {
    day: "2-digit", month: "2-digit", year: "numeric",
    hour: "2-digit", minute: "2-digit",
  });
}

function formatDuration(seconds?: number) {
  if (!seconds) return "—";
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(rest).padStart(2, "0")}`;
}

function submissionReviewLabel(status: TestSubmission["reviewStatus"]): string {
  if (status === SUBMISSION_REVIEW_STATUS.FULLY_CHECKED) return "Повністю перевірено";
  if (status === SUBMISSION_REVIEW_STATUS.PARTIALLY_CHECKED) return "Частково перевірено";
  return "Неперевірено";
}

function completionReasonLabel(reason: TestSubmission["completionReason"]): string {
  if (reason === COMPLETION_REASON.TIME_EXPIRED) return "час вичерпано";
  if (reason === COMPLETION_REASON.STRICT_EXIT) return "строгий вихід";
  return "надіслано вручну";
}

function typingStats(history: QuestionTypingHistory) {
  const pasteEvents = history.events.filter((e) => e.type === "paste");
  const deleteEvents = history.events.filter((e) => e.type === "delete");
  const typeEvents = history.events.filter((e) => e.type === "type");
  const pasteChars = pasteEvents.reduce((sum, e) => sum + e.delta, 0);
  const totalAddedChars = history.events.filter((e) => e.delta > 0).reduce((sum, e) => sum + e.delta, 0);
  const typedChars = typeEvents.reduce((sum, e) => sum + e.delta, 0);
  const typingMinutes = history.totalMs / 60000;

  return {
    pasteCount: pasteEvents.length,
    pasteRatio: totalAddedChars > 0 ? pasteChars / totalAddedChars : 0,
    deleteCount: deleteEvents.length,
    wpm: typingMinutes > 0 ? Math.round(typedChars / 5 / typingMinutes) : 0,
  };
}

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

function TypingTimeline({ history }: { history: QuestionTypingHistory }) {
  const BUCKET_COUNT = 60;
  const stats = typingStats(history);

  if (!history.events.length || history.totalMs === 0) return null;

  const buckets: Array<"type" | "paste" | "delete" | "idle"> = Array(BUCKET_COUNT).fill("idle");
  history.events.forEach((event) => {
    const idx = Math.min(BUCKET_COUNT - 1, Math.floor((event.t / history.totalMs) * BUCKET_COUNT));
    if (buckets[idx] === "idle" || event.type === "paste") buckets[idx] = event.type;
  });

  const bucketColors: Record<string, string> = {
    idle: "bg-neutral-100",
    type: "bg-green-400",
    paste: "bg-orange-400",
    delete: "bg-neutral-300",
  };

  return (
    <div className="mt-3 border border-neutral-200 bg-neutral-50 px-3 py-2.5">
      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-medium text-neutral-500">Динаміка набору</span>
        <div className="flex items-center gap-3 text-xs text-neutral-400">
          <span className="flex items-center gap-1"><span className="inline-block h-2 w-2 bg-green-400" />набір</span>
          <span className="flex items-center gap-1"><span className="inline-block h-2 w-2 bg-orange-400" />вставка</span>
          <span className="flex items-center gap-1"><span className="inline-block h-2 w-2 bg-neutral-300" />видалення</span>
          <span className="flex items-center gap-1"><span className="inline-block h-2 w-2 border border-neutral-200 bg-neutral-100" />пауза</span>
        </div>
      </div>
      <div className="flex h-3 gap-px overflow-hidden">
        {buckets.map((bucket, index) => (
          <div key={index} className={`flex-1 ${bucketColors[bucket]}`} />
        ))}
      </div>
      <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-neutral-400">
        {stats.wpm > 0 && <span>~{stats.wpm} слів/хв</span>}
        <span>{stats.deleteCount} виправлень</span>
        {stats.pasteCount > 0 && (
          <span className="text-orange-500">
            {stats.pasteCount} вставок · {Math.round(stats.pasteRatio * 100)}% тексту
          </span>
        )}
      </div>
    </div>
  );
}

function DetectionSummary({ answer }: { answer: Answer }) {
  const result = answer.aiDetectionResult;
  if (!result) return null;

  const variant = result.label === "ai" ? "ai" : result.label === "uncertain" ? "uncertain" : "human";

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Badge variant={variant}>
        {result.label === "ai" ? "ШІ" : result.label === "uncertain" ? "Невизначено" : "Людина"}
        <span className="ml-1 opacity-75">{(result.probability * 100).toFixed(0)}%</span>
      </Badge>
      {result.confidence !== null && (
        <span className="text-xs text-neutral-500">
          впевненість {(result.confidence * 100).toFixed(0)}%
        </span>
      )}
    </div>
  );
}

function DetectionDetails({ answer }: { answer: Answer }) {
  const [expanded, setExpanded] = useState(false);
  const result = answer.aiDetectionResult;
  if (!result) return null;

  const wordCountMatch = result.explanation?.match(/(\d+)\s+слів/);
  const wordCount = wordCountMatch ? Number(wordCountMatch[1]) : null;
  const aiPct = Math.round(result.probability * 100);
  const confPct = result.confidence !== null ? Math.round(result.confidence * 100) : null;
  const suspiciousChunks = result.chunks?.filter((c) => c.disagreement || c.ensemble >= 0.55) ?? [];

  return (
    <div className="mt-2 border border-neutral-200">
      <button
        type="button"
        onClick={() => setExpanded((c) => !c)}
        className="flex w-full items-center justify-between px-3 py-2 text-left hover:bg-neutral-50"
      >
        <span className="text-xs font-medium text-neutral-600">Детальний AI-аналіз</span>
        <span className="text-xs text-neutral-400">{expanded ? "▲" : "▼"}</span>
      </button>

      {expanded && (
        <div className="space-y-3 border-t border-neutral-200 p-3">
          {/* Key metrics */}
          <div className="flex flex-wrap gap-2">
            <div className="flex items-center gap-1.5 border border-neutral-200 bg-neutral-50 px-2.5 py-1.5">
              <span className="text-xs text-neutral-500">AI-ймовірність</span>
              <span className={`text-sm font-semibold ${aiPct >= 70 ? "text-red-600" : aiPct >= 40 ? "text-yellow-600" : "text-green-600"}`}>
                {aiPct}%
              </span>
            </div>
            {confPct !== null && (
              <div className="flex items-center gap-1.5 border border-neutral-200 bg-neutral-50 px-2.5 py-1.5">
                <span className="text-xs text-neutral-500">Впевненість</span>
                <span className="text-sm font-semibold text-neutral-700">{confPct}%</span>
              </div>
            )}
            {wordCount !== null && (
              <div className="flex items-center gap-1.5 border border-neutral-200 bg-neutral-50 px-2.5 py-1.5">
                <span className="text-xs text-neutral-500">Слів</span>
                <span className="text-sm font-semibold text-neutral-700">{wordCount}</span>
              </div>
            )}
          </div>

          {/* Warnings */}
          {result.warnings && result.warnings.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {result.warnings.map((w) => (
                <span key={w} className="border border-yellow-200 bg-yellow-50 px-2 py-1 text-xs text-yellow-700">
                  ⚠ {w}
                </span>
              ))}
            </div>
          )}

          {/* Human signals */}
          {result.analysis?.human_signals_detected?.length ? (
            <div>
              <div className="mb-1.5 text-xs font-medium text-neutral-500">Людські сигнали</div>
              <div className="flex flex-wrap gap-1.5">
                {result.analysis.human_signals_detected.map((signal) => (
                  <span key={signal} className="border border-green-200 bg-green-50 px-2 py-1 text-xs text-green-700">
                    {HUMAN_SIGNAL_LABELS[signal] ?? signal}
                  </span>
                ))}
              </div>
            </div>
          ) : null}

          {/* Suspicious chunks */}
          {suspiciousChunks.length > 0 && (
            <div>
              <div className="mb-1.5 text-xs font-medium text-neutral-500">Підозрілі фрагменти</div>
              <div className="space-y-2">
                {suspiciousChunks.slice(0, 3).map((chunk) => {
                  const pct = Math.round(chunk.ensemble * 100);
                  const barColor = pct >= 80 ? "bg-red-400" : pct >= 60 ? "bg-orange-400" : "bg-yellow-400";
                  const textColor = pct >= 80 ? "text-red-600" : pct >= 60 ? "text-orange-600" : "text-yellow-600";
                  return (
                    <div key={chunk.index} className="border border-neutral-200 bg-white p-2.5">
                      <div className="mb-1.5 flex items-center gap-2">
                        <div className="h-1.5 flex-1 bg-neutral-100">
                          <div className={`h-full ${barColor}`} style={{ width: `${pct}%` }} />
                        </div>
                        <span className={`text-xs font-medium tabular-nums ${textColor}`}>{pct}% AI</span>
                      </div>
                      <p className="text-xs leading-5 text-neutral-700">{chunk.text}</p>
                      {chunk.style_notes.length > 0 && (
                        <div className="mt-1.5 flex flex-wrap gap-1">
                          {chunk.style_notes.map((note) => (
                            <span key={note} className="border border-neutral-200 bg-neutral-50 px-1.5 py-0.5 text-xs text-neutral-500">
                              {note}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function ReviewStatusBadge({ submission }: { submission: TestSubmission }) {
  if (submission.reviewStatus === SUBMISSION_REVIEW_STATUS.FULLY_CHECKED) {
    return <Badge variant="success">повністю перевірено</Badge>;
  }
  if (submission.reviewStatus === SUBMISSION_REVIEW_STATUS.PARTIALLY_CHECKED) {
    return <Badge variant="warning">частково перевірено</Badge>;
  }
  return <Badge variant="neutral">неперевірено</Badge>;
}


function AnswerReviewCard({
  submission,
  question,
  answer,
  draft,
  savingAnswerId,
  onDraftChange,
  onSave,
}: {
  submission: TestSubmission;
  question: Question;
  answer: Answer;
  draft: { awardedPoints: string; teacherFeedback: string };
  savingAnswerId: string | null;
  onDraftChange: (answerId: string, field: "awardedPoints" | "teacherFeedback", value: string) => void;
  onSave: (submissionId: string, answerId: string) => Promise<void>;
}) {
  const formattedValue = Array.isArray(answer.value) ? answer.value.join(", ") : answer.value || "—";
  const needsManualReview = isManualReviewQuestion(question.type);

  return (
    <div className="border border-neutral-200 bg-white p-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <p className="mb-1 text-xs font-medium text-neutral-500">{question.text}</p>
          <p className="whitespace-pre-wrap text-sm leading-6 text-neutral-800">{formattedValue}</p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-1.5">
          <span className="border border-neutral-200 bg-neutral-50 px-2 py-1 text-xs tabular-nums text-neutral-600">
            {answer.awardedPoints ?? 0}/{answer.maxPoints ?? question.points} б
          </span>
          {needsManualReview ? (
            <Badge variant={answer.manualReviewStatus === MANUAL_REVIEW_STATUS.CHECKED ? "success" : "warning"}>
              {answer.manualReviewStatus === MANUAL_REVIEW_STATUS.CHECKED ? "перевірено" : "очікує"}
            </Badge>
          ) : answer.isCorrect !== undefined ? (
            <Badge variant={answer.isCorrect ? "success" : "warning"}>
              {answer.isCorrect ? "правильно" : "неправильно"}
            </Badge>
          ) : null}
        </div>
      </div>

      {answer.aiDetectionResult && (
        <div className="mt-2">
          <DetectionSummary answer={answer} />
          <DetectionDetails answer={answer} />
        </div>
      )}

      {answer.typingHistory && <TypingTimeline history={answer.typingHistory} />}

      {needsManualReview && (
        <div className="mt-3 border-t border-neutral-200 pt-3">
          <div className="grid gap-3 md:grid-cols-[100px_minmax(0,1fr)_auto] md:items-end">
            <div>
              <p className="mb-1 text-xs font-medium text-neutral-500">Бали</p>
              <Input
                type="number"
                min={0}
                max={question.points}
                value={draft.awardedPoints}
                onChange={(e) => onDraftChange(answer.id, "awardedPoints", e.target.value)}
              />
            </div>
            <div>
              <p className="mb-1 text-xs font-medium text-neutral-500">Коментар</p>
              <Textarea
                rows={2}
                value={draft.teacherFeedback}
                onChange={(e) => onDraftChange(answer.id, "teacherFeedback", e.target.value)}
                placeholder="Необов'язковий коментар"
              />
            </div>
            <Button
              type="button"
              variant="primary"
              onClick={() => void onSave(submission.id, answer.id)}
              disabled={savingAnswerId === answer.id}
            >
              {savingAnswerId === answer.id ? "..." : "Зберегти"}
            </Button>
          </div>
          {answer.teacherFeedback && (
            <p className="mt-2 text-xs text-neutral-400">
              Поточний коментар: {answer.teacherFeedback}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function SubmissionCard({
  submission,
  questions,
  drafts,
  savingAnswerId,
  onDraftChange,
  onSave,
}: {
  submission: TestSubmission;
  questions: Question[];
  drafts: ReviewDraftMap;
  savingAnswerId: string | null;
  onDraftChange: (answerId: string, field: "awardedPoints" | "teacherFeedback", value: string) => void;
  onSave: (submissionId: string, answerId: string) => Promise<void>;
}) {
  const [expanded, setExpanded] = useState(false);
  const scoreRatio = submission.maxScore > 0 ? submission.score / submission.maxScore : 0;
  const scoreColor = scoreRatio >= 0.75 ? "text-green-600" : scoreRatio >= 0.5 ? "text-yellow-600" : "text-red-600";

  return (
    <Card padding="none" className="section-card overflow-hidden">
      <button
        type="button"
        onClick={() => setExpanded((c) => !c)}
        className="flex w-full flex-wrap items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-neutral-50"
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-medium text-neutral-700">{formatDate(submission.submittedAt)}</span>
          <ReviewStatusBadge submission={submission} />
          <Badge variant="neutral">{completionReasonLabel(submission.completionReason)}</Badge>
          {submission.requiresManualReview && <Badge variant="warning">потребує перевірки</Badge>}
        </div>
        <div className="flex items-center gap-3 text-xs text-neutral-500">
          <span className={`font-semibold tabular-nums ${scoreColor}`}>
            {submission.score}/{submission.maxScore} б
          </span>
          <span className="text-neutral-300">·</span>
          <span>{submission.manualReviewProgress.checked}/{submission.manualReviewProgress.total} перевірено</span>
          <span className="text-neutral-400">{expanded ? "▲" : "▼"}</span>
        </div>
      </button>

      {expanded && (
        <div className="border-t border-neutral-200 p-4">
          <div className="mb-4 grid grid-cols-2 gap-2 md:grid-cols-4">
            {[
              { label: "Статус", value: submissionReviewLabel(submission.reviewStatus) },
              { label: "Результат", value: `${submission.score}/${submission.maxScore}`, colored: true },
              { label: "Тривалість", value: formatDuration(submission.timeSpentSeconds) },
              {
                label: "Ручна перевірка",
                value: submission.manualReviewProgress.unchecked > 0
                  ? `${submission.manualReviewProgress.unchecked} залишилось`
                  : "виконано",
              },
            ].map(({ label, value, colored }) => (
              <div key={label} className="border border-neutral-200 bg-neutral-50 px-3 py-2">
                <p className="text-xs text-neutral-500">{label}</p>
                <p className={`mt-0.5 text-sm font-medium ${colored ? scoreColor : "text-neutral-800"}`}>
                  {value}
                </p>
              </div>
            ))}
          </div>

          <div className="flex flex-col gap-3">
            {submission.answers.map((answer) => {
              const question = questions.find((q) => q.id === answer.questionId);
              if (!question) return null;

              const draft = drafts[answer.id] ?? {
                awardedPoints: String(answer.awardedPoints ?? 0),
                teacherFeedback: answer.teacherFeedback ?? "",
              };

              return (
                <AnswerReviewCard
                  key={answer.id}
                  submission={submission}
                  question={question}
                  answer={answer}
                  draft={draft}
                  savingAnswerId={savingAnswerId}
                  onDraftChange={onDraftChange}
                  onSave={onSave}
                />
              );
            })}
          </div>
        </div>
      )}
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default function ResultsPage() {
  const { id: testId } = useParams<{ id: string }>();
  const router = useRouter();

  const [data, setData] = useState<ResultsData | null>(null);
  const [reviewDrafts, setReviewDrafts] = useState<ReviewDraftMap>({});
  const [savingAnswerId, setSavingAnswerId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isAuthenticated()) {
      router.push("/auth/login");
      return;
    }

    ApiClient.tests
      .getSubmissions(testId)
      .then((loaded) => {
        setData(loaded);
        setReviewDrafts(
          Object.fromEntries(
            loaded.submissions.flatMap((s) =>
              s.answers
                .filter((a) => a.manualReviewStatus !== MANUAL_REVIEW_STATUS.NOT_REQUIRED)
                .map((a) => [
                  a.id,
                  { awardedPoints: String(a.awardedPoints ?? 0), teacherFeedback: a.teacherFeedback ?? "" },
                ])
            )
          )
        );
      })
      .catch((e) => setError(e instanceof Error ? e.message : "Не вдалося завантажити результати"))
      .finally(() => setIsLoading(false));
  }, [router, testId]);

  const summary = useMemo(() => {
    if (!data) return { totalSubmissions: 0, fullyChecked: 0, pendingManualReview: 0, unchecked: 0 };
    return {
      totalSubmissions: data.submissions.length,
      fullyChecked: data.submissions.filter((s) => s.reviewStatus === SUBMISSION_REVIEW_STATUS.FULLY_CHECKED).length,
      pendingManualReview: data.submissions.filter((s) => s.requiresManualReview).length,
      unchecked: data.submissions.filter((s) => s.reviewStatus === SUBMISSION_REVIEW_STATUS.UNCHECKED).length,
    };
  }, [data]);

  function handleDraftChange(answerId: string, field: "awardedPoints" | "teacherFeedback", value: string) {
    setReviewDrafts((cur) => ({
      ...cur,
      [answerId]: {
        awardedPoints: cur[answerId]?.awardedPoints ?? "0",
        teacherFeedback: cur[answerId]?.teacherFeedback ?? "",
        [field]: value,
      },
    }));
  }

  async function handleSaveReview(submissionId: string, answerId: string) {
    if (!data) return;
    const draft = reviewDrafts[answerId];
    setSavingAnswerId(answerId);
    setError("");
    try {
      const updated = await ApiClient.tests.reviewAnswer(testId, submissionId, answerId, {
        awardedPoints: Number(draft?.awardedPoints ?? 0),
        teacherFeedback: draft?.teacherFeedback ?? "",
      });
      setData((cur) =>
        cur ? { ...cur, submissions: cur.submissions.map((s) => (s.id === updated.id ? updated : s)) } : cur
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Не вдалося зберегти перевірку");
    } finally {
      setSavingAnswerId(null);
    }
  }

  if (isLoading) {
    return <div className="page-shell text-sm text-neutral-400">Завантаження результатів...</div>;
  }
  if (error && !data) {
    return <div className="page-shell text-sm text-red-500">{error}</div>;
  }
  if (!data) return null;

  return (
    <div className="page-shell">
      <Link href="/tests" className="text-sm text-neutral-400 hover:text-neutral-950">
        ← До тестів
      </Link>

      <div className="page-heading mt-4">
        <p className="mb-1 text-xs font-medium uppercase tracking-wider text-neutral-400">
          Перевірка відповідей
        </p>
        <h1 className="page-title">{data.test.title}</h1>
      </div>

      {error && (
        <div className="mb-4 border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
          {error}
        </div>
      )}

      <div className="mb-5 grid grid-cols-2 gap-2 md:grid-cols-4">
        <div className="border border-neutral-200 bg-white px-3 py-2.5">
          <p className="text-xs text-neutral-500">Усі спроби</p>
          <p className="mt-0.5 text-xl font-semibold tabular-nums text-neutral-950">
            {summary.totalSubmissions}
          </p>
        </div>
        <div className="border border-neutral-200 bg-white px-3 py-2.5">
          <p className="text-xs text-neutral-500">Повністю перевірено</p>
          <p className="mt-0.5 text-xl font-semibold tabular-nums text-green-600">
            {summary.fullyChecked}
          </p>
        </div>
        <div className="border border-neutral-200 bg-white px-3 py-2.5">
          <p className="text-xs text-neutral-500">Потребують перевірки</p>
          <p className="mt-0.5 text-xl font-semibold tabular-nums text-yellow-600">
            {summary.pendingManualReview}
          </p>
        </div>
        <div className="border border-neutral-200 bg-white px-3 py-2.5">
          <p className="text-xs text-neutral-500">Ще не перевірені</p>
          <p className="mt-0.5 text-xl font-semibold tabular-nums text-neutral-500">
            {summary.unchecked}
          </p>
        </div>
      </div>

      {data.submissions.length === 0 ? (
        <div className="border border-neutral-200 bg-white px-6 py-12 text-center text-sm text-neutral-400">
          Відповідей ще немає.
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {data.submissions.map((submission) => (
            <SubmissionCard
              key={submission.id}
              submission={submission}
              questions={data.test.questions}
              drafts={reviewDrafts}
              savingAnswerId={savingAnswerId}
              onDraftChange={handleDraftChange}
              onSave={handleSaveReview}
            />
          ))}
        </div>
      )}
    </div>
  );
}
