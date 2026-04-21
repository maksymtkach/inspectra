"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { ApiClient } from "@/lib/api-client";
import { isAuthenticated } from "@/lib/auth-token";
import { Card, SectionLabel, Badge } from "@/components/ui";
import type { Test, TestSubmission, Question, QuestionTypingHistory } from "@core/types";

interface ResultsData {
  test: Test;
  submissions: TestSubmission[];
}

function formatDate(date: Date | string) {
  return new Date(date).toLocaleString("uk-UA", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatDuration(ms: number) {
  if (ms < 1000) return "<1 с";
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s} с`;
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return rem > 0 ? `${m} хв ${rem} с` : `${m} хв`;
}

// ─── Typing History ────────────────────────────────────────────────────────────

function typingStats(history: QuestionTypingHistory) {
  const pasteEvents = history.events.filter((e) => e.type === "paste");
  const deleteEvents = history.events.filter((e) => e.type === "delete");
  const typeEvents = history.events.filter((e) => e.type === "type");

  const pasteChars = pasteEvents.reduce((s, e) => s + e.delta, 0);
  const totalAddedChars = history.events
    .filter((e) => e.delta > 0)
    .reduce((s, e) => s + e.delta, 0);

  const typedChars = typeEvents.reduce((s, e) => s + e.delta, 0);
  const typingMinutes = history.totalMs / 60000;
  const wpm = typingMinutes > 0 ? Math.round(typedChars / 5 / typingMinutes) : 0;

  return {
    totalMs: history.totalMs,
    pasteCount: pasteEvents.length,
    pasteChars,
    pasteRatio: totalAddedChars > 0 ? pasteChars / totalAddedChars : 0,
    deleteCount: deleteEvents.length,
    wpm,
  };
}

function TypingTimeline({ history }: { history: QuestionTypingHistory }) {
  const BUCKETS = 60;
  const stats = typingStats(history);

  if (history.events.length === 0 || history.totalMs === 0) return null;

  const buckets: Array<"type" | "paste" | "delete" | "idle"> = Array(BUCKETS).fill("idle");
  history.events.forEach((event) => {
    const idx = Math.min(BUCKETS - 1, Math.floor((event.t / history.totalMs) * BUCKETS));
    if (buckets[idx] === "idle" || event.type === "paste") {
      buckets[idx] = event.type;
    }
  });

  const COLOR: Record<string, string> = {
    idle: "bg-neutral-100",
    type: "bg-green-400",
    paste: "bg-orange-400",
    delete: "bg-neutral-300",
  };

  const isPasteHeavy = stats.pasteRatio > 0.8;
  const isSinglePaste = stats.pasteCount === 1 && stats.pasteRatio > 0.9;

  return (
    <div className="mt-3">
      <div className="flex gap-px h-5 overflow-hidden" title="Хронологія вводу">
        {buckets.map((type, i) => (
          <div key={i} className={`flex-1 ${COLOR[type]}`} />
        ))}
      </div>

      <div className="flex items-center gap-4 mt-1.5 text-xs text-neutral-400">
        <span className="flex items-center gap-1"><span className="w-2 h-2 bg-green-400 inline-block" /> друк</span>
        <span className="flex items-center gap-1"><span className="w-2 h-2 bg-orange-400 inline-block" /> вставка</span>
        <span className="flex items-center gap-1"><span className="w-2 h-2 bg-neutral-300 inline-block" /> видалення</span>
        <span className="flex items-center gap-1"><span className="w-2 h-2 bg-neutral-100 border inline-block" /> пауза</span>
      </div>

      <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2 text-xs text-neutral-500">
        <span>Час: {formatDuration(stats.totalMs)}</span>
        {stats.wpm > 0 && <span>Швидкість: ~{stats.wpm} слів/хв (лише друк)</span>}
        {stats.deleteCount > 0 && <span>Виправлення: {stats.deleteCount}</span>}
        {stats.pasteCount > 0 && (
          <span className="text-orange-600 font-medium">
            Вставки: {stats.pasteCount} ({Math.round(stats.pasteRatio * 100)}% тексту)
          </span>
        )}
      </div>

      {isSinglePaste && (
        <div className="mt-2 text-xs border-l-2 border-orange-400 pl-2 text-orange-700">
          Весь текст вставлено за одну операцію — можлива підготовка поза формою.
        </div>
      )}
      {isPasteHeavy && !isSinglePaste && (
        <div className="mt-2 text-xs border-l-2 border-orange-400 pl-2 text-orange-700">
          Більше 80% тексту вставлено, а не надруковано.
        </div>
      )}
      {stats.deleteCount === 0 && stats.totalMs > 5000 && stats.pasteRatio < 0.5 && (
        <div className="mt-2 text-xs border-l-2 border-neutral-300 pl-2 text-neutral-500">
          Жодних виправлень — нетипово для живого набору.
        </div>
      )}
    </div>
  );
}

// ─── Submission card ───────────────────────────────────────────────────────────

function SubmissionCard({ submission, questions, index }: {
  submission: TestSubmission;
  questions: Question[];
  index: number;
}) {
  const [expanded, setExpanded] = useState(false);

  const openEndedAnswers = submission.answers.filter((a) => {
    const q = questions.find((q) => q.id === a.questionId);
    return (q?.type === "open-ended" || q?.type === "short-text") && a.aiDetectionResult;
  });
  const aiCount = openEndedAnswers.filter((a) => a.aiDetectionResult?.label === "ai").length;

  const hasTypingData = submission.answers.some((a) => a.typingHistory);
  const hasPaste = submission.answers.some(
    (a) => a.typingHistory && typingStats(a.typingHistory).pasteCount > 0
  );

  return (
    <Card padding="none" className="overflow-hidden">
      <button
        type="button"
        onClick={() => setExpanded(!expanded)}
        className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition-colors hover:bg-neutral-50"
      >
        <div className="flex items-center gap-3 flex-wrap">
          <SectionLabel as="div">#{index + 1}</SectionLabel>
          <span className="text-sm text-neutral-600">{formatDate(submission.submittedAt)}</span>
          {submission.respondentId && (
            <Badge variant="neutral">авторизований користувач</Badge>
          )}
          {hasPaste && (
            <Badge variant="paste">є вставка</Badge>
          )}
          {hasTypingData && !hasPaste && (
            <Badge variant="success">набрано вручну</Badge>
          )}
        </div>
        <div className="flex items-center gap-3">
          {openEndedAnswers.length > 0 && (
            <SectionLabel as="div">{aiCount}/{openEndedAnswers.length} позначено як ШІ</SectionLabel>
          )}
          <span className="text-neutral-400 text-sm">{expanded ? "Згорнути" : "Розгорнути"}</span>
        </div>
      </button>

      {expanded && (
        <div className="flex flex-col gap-5 border-t border-neutral-200 px-5 py-4">
          {submission.answers.map((answer) => {
            const question = questions.find((q) => q.id === answer.questionId);
            if (!question) return null;

            return (
              <div key={answer.id}>
                <SectionLabel as="div" className="mb-1">{question.text}</SectionLabel>
                <p className="text-sm text-neutral-800 whitespace-pre-wrap mb-2">
                  {answer.value || <span className="text-neutral-400 italic">—</span>}
                </p>

                {answer.aiDetectionResult && (
                  <Badge
                    variant={
                      answer.aiDetectionResult.label === "ai" ? "ai"
                      : answer.aiDetectionResult.label === "uncertain" ? "uncertain"
                      : "human"
                    }
                  >
                    <span className="capitalize">
                      {answer.aiDetectionResult.label === "ai"
                        ? "ШІ"
                        : answer.aiDetectionResult.label === "human"
                          ? "Людина"
                          : "Невизначено"}
                    </span>
                    <span className="opacity-75 ml-1">{(answer.aiDetectionResult.probability * 100).toFixed(0)}%</span>
                  </Badge>
                )}

                {answer.typingHistory && (
                  <TypingTimeline history={answer.typingHistory} />
                )}
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}

// ─── Page ──────────────────────────────────────────────────────────────────────

export default function ResultsPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const testId = params.id;

  const [data, setData] = useState<ResultsData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isAuthenticated()) {
      router.push("/auth/login");
      return;
    }

    ApiClient.tests
      .getSubmissions(testId)
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : "Не вдалося завантажити результати"))
      .finally(() => setIsLoading(false));
  }, [testId, router]);

  if (isLoading) return <div className="p-8 text-sm text-neutral-400">Завантаження результатів...</div>;
  if (error) return <div className="p-8 text-sm text-red-500">{error}</div>;
  if (!data) return null;

  const { test, submissions } = data;

  const openEndedAnswers = submissions.flatMap((s) =>
    s.answers.filter((a) => {
      const q = test.questions.find((q) => q.id === a.questionId);
      return (q?.type === "open-ended" || q?.type === "short-text") && a.aiDetectionResult;
    })
  );
  const aiCount = openEndedAnswers.filter((a) => a.aiDetectionResult?.label === "ai").length;
  const uncertainCount = openEndedAnswers.filter((a) => a.aiDetectionResult?.label === "uncertain").length;

  const pasteSubmissions = submissions.filter((s) =>
    s.answers.some((a) => a.typingHistory && typingStats(a.typingHistory).pasteCount > 0)
  ).length;

  return (
    <div className="page-shell">
      <Link href="/tests" className="text-sm text-neutral-400 hover:text-neutral-950">← До тестів</Link>

      <div className="page-heading mt-4">
        <SectionLabel as="div" className="mb-1">Результати</SectionLabel>
        <h1 className="page-title">{test.title}</h1>
        <p className="mt-3 font-mono text-xs uppercase tracking-wider text-neutral-400">
          {test.questions.length} {test.questions.length === 1 ? "питання" : test.questions.length >= 2 && test.questions.length <= 4 ? "питання" : "питань"}
          {test.timeLimit ? ` · ліміт ${test.timeLimit} хв` : ""}
        </p>
      </div>

      {/* Summary stats */}
      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card padding="lg">
          <p className="text-2xl font-bold text-neutral-950">{submissions.length}</p>
          <SectionLabel as="div" className="mt-1">усі відповіді</SectionLabel>
        </Card>
        {openEndedAnswers.length > 0 && (
          <>
            <Card padding="lg">
              <p className="text-2xl font-bold text-red-600">{aiCount}</p>
              <SectionLabel as="div" className="mt-1">позначено як ШІ</SectionLabel>
            </Card>
            <Card padding="lg">
              <p className="text-2xl font-bold text-yellow-600">{uncertainCount}</p>
              <SectionLabel as="div" className="mt-1">невизначені</SectionLabel>
            </Card>
          </>
        )}
        {pasteSubmissions > 0 && (
          <Card padding="lg" className="border-orange-200 bg-orange-50">
            <p className="text-2xl font-bold text-orange-600">{pasteSubmissions}</p>
            <SectionLabel as="div" className="mt-1 text-orange-500">з вставкою</SectionLabel>
          </Card>
        )}
      </div>

      {submissions.length === 0 ? (
        <div className="text-center py-16 text-neutral-400">
          <p className="text-sm">Відповідей ще немає.</p>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {submissions.map((submission, index) => (
            <SubmissionCard
              key={submission.id}
              submission={submission}
              questions={test.questions}
              index={index}
            />
          ))}
        </div>
      )}
    </div>
  );
}
