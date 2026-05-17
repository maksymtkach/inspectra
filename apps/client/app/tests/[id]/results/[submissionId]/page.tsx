"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { ApiClient } from "@/lib/api-client";
import { HUMAN_SIGNAL_LABELS } from "@/lib/constants";
import { isAuthenticated } from "@/lib/auth-token";
import { Badge, Breadcrumbs, Button, Input, SectionLabel, Textarea } from "@/components/ui";
import type { Answer, Question, QuestionTypingHistory, Test, TestSubmission } from "@core/types";
import { COMPLETION_REASON, MANUAL_REVIEW_STATUS, SUBMISSION_REVIEW_STATUS } from "@core/constants";
import { isManualReviewQuestion } from "@core/utils";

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
    <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5">
      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-medium text-slate-500">Динаміка набору тексту</span>
        <div className="flex items-center gap-3 text-xs text-slate-400">
          <span className="flex items-center gap-1"><span className="inline-block h-2 w-2 rounded-sm bg-green-400" />набір</span>
          <span className="flex items-center gap-1"><span className="inline-block h-2 w-2 rounded-sm bg-orange-400" />вставка</span>
          <span className="flex items-center gap-1"><span className="inline-block h-2 w-2 rounded-sm bg-slate-300" />видалення</span>
          <span className="flex items-center gap-1"><span className="inline-block h-2 w-2 rounded-sm border border-slate-200 bg-slate-100" />пауза</span>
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
  const verdictLabel = result.label === "ai" ? "Згенеровано ШІ" : result.label === "uncertain" ? "Невизначено" : "Людський текст";
  const aiPct = Math.round(result.probability * 100);

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Badge variant={variant}>{verdictLabel}</Badge>
      <span className="text-xs text-neutral-500">
        ймовірність ШІ: <span className="font-medium text-neutral-700">{aiPct}%</span>
      </span>
      {result.confidence !== null && (
        <span className="text-xs text-neutral-400">
          · впевненість моделі: {Math.round(result.confidence * 100)}%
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
    <div className="mt-2 overflow-hidden rounded-xl border border-slate-200">
      <button
        type="button"
        onClick={() => setExpanded((c) => !c)}
        className="flex w-full items-center justify-between px-3 py-2 text-left hover:bg-slate-50 transition-colors"
      >
        <span className="text-xs font-medium text-slate-600">Детальний AI-аналіз</span>
        <span className="text-xs text-slate-400">{expanded ? "▲" : "▼"}</span>
      </button>

      {expanded && (
        <div className="space-y-3 border-t border-slate-200 p-3">
          <div className="flex flex-wrap gap-2">
            <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5">
              <span className="text-xs text-slate-500">AI-ймовірність</span>
              <span className={`text-sm font-semibold ${aiPct >= 70 ? "text-red-600" : aiPct >= 40 ? "text-yellow-600" : "text-green-600"}`}>
                {aiPct}%
              </span>
            </div>
            {confPct !== null && (
              <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5">
                <span className="text-xs text-slate-500">Впевненість</span>
                <span className="text-sm font-semibold text-slate-700">{confPct}%</span>
              </div>
            )}
            {wordCount !== null && (
              <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5">
                <span className="text-xs text-slate-500">Слів</span>
                <span className="text-sm font-semibold text-slate-700">{wordCount}</span>
              </div>
            )}
          </div>

          {result.warnings && result.warnings.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {result.warnings.map((w) => (
                <span key={w} className="rounded-full border border-amber-200 bg-amber-50 px-2 py-1 text-xs text-amber-700">
                  ⚠ {w}
                </span>
              ))}
            </div>
          )}

          {result.analysis?.human_signals_detected?.length ? (
            <div>
              <div className="mb-1.5 text-xs font-medium text-slate-500">Людські сигнали</div>
              <div className="flex flex-wrap gap-1.5">
                {result.analysis.human_signals_detected.map((signal) => (
                  <span key={signal} className="rounded-full border border-green-200 bg-green-50 px-2 py-1 text-xs text-green-700">
                    {HUMAN_SIGNAL_LABELS[signal] ?? signal}
                  </span>
                ))}
              </div>
            </div>
          ) : null}

          {suspiciousChunks.length > 0 && (
            <div>
              <div className="mb-1.5 text-xs font-medium text-slate-500">Підозрілі фрагменти</div>
              <div className="space-y-2">
                {suspiciousChunks.slice(0, 3).map((chunk) => {
                  const pct = Math.round(chunk.ensemble * 100);
                  const barColor = pct >= 80 ? "bg-red-400" : pct >= 60 ? "bg-orange-400" : "bg-yellow-400";
                  const textColor = pct >= 80 ? "text-red-600" : pct >= 60 ? "text-orange-600" : "text-yellow-600";
                  return (
                    <div key={chunk.index} className="rounded-xl border border-slate-200 bg-white p-2.5">
                      <div className="mb-1.5 flex items-center gap-2">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                          <div className={`h-full rounded-full ${barColor}`} style={{ width: `${pct}%` }} />
                        </div>
                        <span className={`text-xs font-medium tabular-nums ${textColor}`}>{pct}% AI</span>
                      </div>
                      <p className="text-xs leading-5 text-slate-700">{chunk.text}</p>
                      {chunk.style_notes.length > 0 && (
                        <div className="mt-1.5 flex flex-wrap gap-1">
                          {chunk.style_notes.map((note) => (
                            <span key={note} className="rounded-full border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-xs text-slate-500">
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
    <div className="rounded-xl border border-slate-200 bg-white p-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <p className="mb-1 text-xs font-medium text-slate-500">{question.text}</p>
          <p className="whitespace-pre-wrap text-sm leading-6 text-slate-800">{formattedValue}</p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-1.5">
          <span className="rounded-full border border-slate-200 bg-slate-50 px-2 py-1 text-xs tabular-nums text-slate-600">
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
        <div className="mt-3 border-t border-slate-100 pt-3">
          <div className="grid gap-3 md:grid-cols-[100px_minmax(0,1fr)_auto] md:items-end">
            <div>
              <p className="mb-1 text-xs font-medium text-slate-500">Бали</p>
              <Input
                type="number"
                min={0}
                max={question.points}
                value={draft.awardedPoints}
                onChange={(e) => onDraftChange(answer.id, "awardedPoints", e.target.value)}
              />
            </div>
            <div>
              <p className="mb-1 text-xs font-medium text-slate-500">Коментар</p>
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

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default function SubmissionDetailPage() {
  const { id: testId, submissionId } = useParams<{ id: string; submissionId: string }>();
  const router = useRouter();

  const [test, setTest] = useState<Test | null>(null);
  const [submission, setSubmission] = useState<TestSubmission | null>(null);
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
        const found = loaded.submissions.find((s) => s.id === submissionId);
        if (!found) throw new Error("Здачу не знайдено");
        setTest(loaded.test);
        setSubmission(found);
        setReviewDrafts(
          Object.fromEntries(
            found.answers
              .filter((a) => a.manualReviewStatus !== MANUAL_REVIEW_STATUS.NOT_REQUIRED)
              .map((a) => [
                a.id,
                { awardedPoints: String(a.awardedPoints ?? 0), teacherFeedback: a.teacherFeedback ?? "" },
              ])
          )
        );
      })
      .catch((e) => setError(e instanceof Error ? e.message : "Не вдалося завантажити результати"))
      .finally(() => setIsLoading(false));
  }, [router, testId, submissionId]);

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

  async function handleSaveReview(subId: string, answerId: string) {
    const draft = reviewDrafts[answerId];
    setSavingAnswerId(answerId);
    setError("");
    try {
      const updated = await ApiClient.tests.reviewAnswer(testId, subId, answerId, {
        awardedPoints: Number(draft?.awardedPoints ?? 0),
        teacherFeedback: draft?.teacherFeedback ?? "",
      });
      setSubmission(updated);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Не вдалося зберегти перевірку");
    } finally {
      setSavingAnswerId(null);
    }
  }

  if (isLoading) {
    return <div className="page-shell text-sm text-slate-400">Завантаження...</div>;
  }
  if (error || !submission || !test) {
    return <div className="page-shell text-sm text-red-500">{error || "Здачу не знайдено"}</div>;
  }

  const scoreRatio = submission.maxScore > 0 ? submission.score / submission.maxScore : 0;
  const scoreColor = scoreRatio >= 0.75 ? "text-green-600" : scoreRatio >= 0.5 ? "text-yellow-600" : "text-red-600";

  const completionBadge =
    submission.completionReason === COMPLETION_REASON.TIME_EXPIRED ? "час вичерпано" :
    submission.completionReason === COMPLETION_REASON.STRICT_EXIT ? "строгий вихід" : null;

  const reviewStatusLabel =
    submission.reviewStatus === SUBMISSION_REVIEW_STATUS.FULLY_CHECKED ? "Повністю перевірено" :
    submission.reviewStatus === SUBMISSION_REVIEW_STATUS.PARTIALLY_CHECKED ? "Частково перевірено" : "Неперевірено";

  return (
    <div className="page-shell">
      <Breadcrumbs className="mb-5" items={[
        { label: "Тести", href: "/tests" },
        { label: test.title, href: `/tests/${testId}` },
        { label: "Здачі", href: `/tests/${testId}/results` },
        { label: formatDate(submission.submittedAt) },
      ]} />

      <div className="page-heading">
        <SectionLabel as="div" className="mb-1">Перегляд здачі</SectionLabel>
        <h1 className="page-title">{test.title}</h1>
      </div>

      {error && (
        <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
          {error}
        </div>
      )}

      {/* Submission meta */}
      <div className="mb-5 grid grid-cols-2 gap-2 md:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white px-3 py-2.5">
          <p className="text-xs text-slate-500">Статус перевірки</p>
          <p className="mt-0.5 text-sm font-medium text-slate-800">{reviewStatusLabel}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white px-3 py-2.5">
          <p className="text-xs text-slate-500">Результат</p>
          <p className={`mt-0.5 text-sm font-medium tabular-nums ${scoreColor}`}>
            {submission.score}/{submission.maxScore} б
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white px-3 py-2.5">
          <p className="text-xs text-slate-500">Тривалість</p>
          <p className="mt-0.5 text-sm font-medium text-slate-800">{formatDuration(submission.timeSpentSeconds)}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white px-3 py-2.5">
          <p className="text-xs text-slate-500">Здано</p>
          <p className="mt-0.5 text-sm font-medium text-slate-800 flex flex-wrap items-center gap-1.5">
            {formatDate(submission.submittedAt)}
            {completionBadge && (
              <span className="rounded-full border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-xs text-slate-500">
                {completionBadge}
              </span>
            )}
          </p>
        </div>
      </div>

      {/* Answers */}
      <div className="flex flex-col gap-3">
        {submission.answers.map((answer) => {
          const question = test.questions.find((q) => q.id === answer.questionId);
          if (!question) return null;

          const draft = reviewDrafts[answer.id] ?? {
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
              onDraftChange={handleDraftChange}
              onSave={handleSaveReview}
            />
          );
        })}
      </div>
    </div>
  );
}
