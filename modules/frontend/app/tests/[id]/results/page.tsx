"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { ApiClient } from "@/lib/api-client";
import { isAuthenticated } from "@/lib/auth-token";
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

function AiBadge({ probability, label }: { probability: number; label: string }) {
  const colors =
    label === "ai"
      ? "bg-red-50 text-red-700 border-red-200"
      : label === "uncertain"
      ? "bg-yellow-50 text-yellow-700 border-yellow-200"
      : "bg-green-50 text-green-700 border-green-200";

  return (
    <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium border ${colors}`}>
      <span className="capitalize">{label}</span>
      <span className="opacity-75">{(probability * 100).toFixed(0)}%</span>
    </span>
  );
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

  // Estimate WPM from typed chars only (avg 5 chars/word)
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

  // Build bucket colors
  const buckets: Array<"type" | "paste" | "delete" | "idle"> = Array(BUCKETS).fill("idle");
  history.events.forEach((event) => {
    const idx = Math.min(
      BUCKETS - 1,
      Math.floor((event.t / history.totalMs) * BUCKETS)
    );
    // paste takes priority, then delete, then type
    if (buckets[idx] === "idle" || event.type === "paste") {
      buckets[idx] = event.type;
    }
  });

  const COLOR: Record<string, string> = {
    idle: "bg-gray-100",
    type: "bg-green-400",
    paste: "bg-orange-400",
    delete: "bg-gray-300",
  };

  const isPasteHeavy = stats.pasteRatio > 0.8;
  const isSinglePaste = stats.pasteCount === 1 && stats.pasteRatio > 0.9;

  return (
    <div className="mt-3">
      {/* Timeline bar */}
      <div className="flex gap-px h-5 rounded overflow-hidden" title="Хронологія вводу">
        {buckets.map((type, i) => (
          <div key={i} className={`flex-1 ${COLOR[type]}`} />
        ))}
      </div>

      {/* Legend */}
      <div className="flex items-center gap-4 mt-1.5 text-xs text-gray-400">
        <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-sm bg-green-400 inline-block" /> друк</span>
        <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-sm bg-orange-400 inline-block" /> вставка</span>
        <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-sm bg-gray-300 inline-block" /> видалення</span>
        <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-sm bg-gray-100 border inline-block" /> пауза</span>
      </div>

      {/* Stats row */}
      <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2 text-xs text-gray-500">
        <span>⏱ {formatDuration(stats.totalMs)}</span>
        {stats.wpm > 0 && <span>⌨️ ~{stats.wpm} WPM (тільки друк)</span>}
        {stats.deleteCount > 0 && <span>⌫ {stats.deleteCount} виправлень</span>}
        {stats.pasteCount > 0 && (
          <span className={stats.pasteCount > 0 ? "text-orange-600 font-medium" : ""}>
            📋 {stats.pasteCount} вставок ({Math.round(stats.pasteRatio * 100)}% тексту)
          </span>
        )}
      </div>

      {/* Warning flags */}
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
        <div className="mt-2 text-xs border-l-2 border-gray-300 pl-2 text-gray-500">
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
    <div className="bg-white border rounded-lg overflow-hidden">
      <button
        type="button"
        onClick={() => setExpanded(!expanded)}
        className="w-full text-left px-4 py-3 flex items-center justify-between gap-4 hover:bg-gray-50 transition-colors"
      >
        <div className="flex items-center gap-3 flex-wrap">
          <span className="text-sm font-medium text-gray-500">#{index + 1}</span>
          <span className="text-sm text-gray-600">{formatDate(submission.submittedAt)}</span>
          {submission.respondentId && (
            <span className="text-xs px-1.5 py-0.5 bg-gray-100 rounded text-gray-500">authenticated</span>
          )}
          {hasPaste && (
            <span className="text-xs px-1.5 py-0.5 bg-orange-50 border border-orange-200 rounded text-orange-600">
              📋 вставка
            </span>
          )}
          {hasTypingData && !hasPaste && (
            <span className="text-xs px-1.5 py-0.5 bg-green-50 border border-green-200 rounded text-green-600">
              ⌨️ набрано
            </span>
          )}
        </div>
        <div className="flex items-center gap-3">
          {openEndedAnswers.length > 0 && (
            <span className="text-xs text-gray-500">
              {aiCount}/{openEndedAnswers.length} AI
            </span>
          )}
          <span className="text-gray-400 text-sm">{expanded ? "▲" : "▼"}</span>
        </div>
      </button>

      {expanded && (
        <div className="border-t px-4 py-3 flex flex-col gap-5">
          {submission.answers.map((answer) => {
            const question = questions.find((q) => q.id === answer.questionId);
            if (!question) return null;

            return (
              <div key={answer.id}>
                <p className="text-xs font-medium text-gray-500 mb-1">{question.text}</p>
                <p className="text-sm text-gray-800 whitespace-pre-wrap mb-2">
                  {answer.value || <span className="text-gray-400 italic">—</span>}
                </p>

                {answer.aiDetectionResult && (
                  <AiBadge
                    probability={answer.aiDetectionResult.probability}
                    label={answer.aiDetectionResult.label}
                  />
                )}

                {answer.typingHistory && (
                  <TypingTimeline history={answer.typingHistory} />
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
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
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load results"))
      .finally(() => setIsLoading(false));
  }, [testId, router]);

  if (isLoading) return <div className="p-8 text-gray-500">Loading results...</div>;
  if (error) return <div className="p-8 text-red-500">{error}</div>;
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
    <div className="max-w-3xl mx-auto p-8">
      <div className="flex items-center gap-3 mb-1">
        <Link href="/tests" className="text-sm text-gray-400 hover:text-black">← My tests</Link>
      </div>

      <h1 className="text-2xl font-bold mt-3 mb-1">{test.title} — Results</h1>
      <p className="text-sm text-gray-500 mb-6">
        {test.questions.length} question{test.questions.length !== 1 ? "s" : ""}
        {test.timeLimit ? ` · ${test.timeLimit} min limit` : ""}
      </p>

      {/* Summary stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
        <div className="bg-white border rounded-lg p-4">
          <p className="text-2xl font-bold">{submissions.length}</p>
          <p className="text-sm text-gray-500 mt-0.5">submissions</p>
        </div>
        {openEndedAnswers.length > 0 && (
          <>
            <div className="bg-white border rounded-lg p-4">
              <p className="text-2xl font-bold text-red-600">{aiCount}</p>
              <p className="text-sm text-gray-500 mt-0.5">AI-flagged</p>
            </div>
            <div className="bg-white border rounded-lg p-4">
              <p className="text-2xl font-bold text-yellow-600">{uncertainCount}</p>
              <p className="text-sm text-gray-500 mt-0.5">uncertain</p>
            </div>
          </>
        )}
        {pasteSubmissions > 0 && (
          <div className="bg-orange-50 border border-orange-200 rounded-lg p-4">
            <p className="text-2xl font-bold text-orange-600">{pasteSubmissions}</p>
            <p className="text-sm text-orange-700 mt-0.5">з вставкою тексту</p>
          </div>
        )}
      </div>

      {submissions.length === 0 ? (
        <div className="text-center py-16 text-gray-500">
          <p>No submissions yet.</p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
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
