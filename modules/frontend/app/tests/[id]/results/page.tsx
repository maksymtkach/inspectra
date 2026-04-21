"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { ApiClient } from "@/lib/api-client";
import { isAuthenticated } from "@/lib/auth-token";
import type { Test, TestSubmission, Question } from "@core/types";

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

function SubmissionCard({ submission, questions, index }: {
  submission: TestSubmission;
  questions: Question[];
  index: number;
}) {
  const [expanded, setExpanded] = useState(false);
  const openEndedAnswers = submission.answers.filter((a) => {
    const q = questions.find((q) => q.id === a.questionId);
    return q?.type === "open-ended" && a.aiDetectionResult;
  });
  const aiCount = openEndedAnswers.filter((a) => a.aiDetectionResult?.label === "ai").length;

  return (
    <div className="bg-white border rounded-lg overflow-hidden">
      <button
        type="button"
        onClick={() => setExpanded(!expanded)}
        className="w-full text-left px-4 py-3 flex items-center justify-between gap-4 hover:bg-gray-50 transition-colors"
      >
        <div className="flex items-center gap-3">
          <span className="text-sm font-medium text-gray-500">#{index + 1}</span>
          <span className="text-sm text-gray-600">{formatDate(submission.submittedAt)}</span>
          {submission.respondentId && (
            <span className="text-xs px-1.5 py-0.5 bg-gray-100 rounded text-gray-500">
              authenticated
            </span>
          )}
        </div>
        <div className="flex items-center gap-3">
          {openEndedAnswers.length > 0 && (
            <span className="text-xs text-gray-500">
              {aiCount}/{openEndedAnswers.length} flagged AI
            </span>
          )}
          <span className="text-gray-400 text-sm">{expanded ? "▲" : "▼"}</span>
        </div>
      </button>

      {expanded && (
        <div className="border-t px-4 py-3 flex flex-col gap-4">
          {submission.answers.map((answer) => {
            const question = questions.find((q) => q.id === answer.questionId);
            if (!question) return null;

            return (
              <div key={answer.id}>
                <p className="text-xs font-medium text-gray-500 mb-1">{question.text}</p>
                <p className="text-sm text-gray-800 whitespace-pre-wrap mb-1.5">
                  {answer.value || <span className="text-gray-400 italic">—</span>}
                </p>
                {answer.aiDetectionResult && (
                  <AiBadge
                    probability={answer.aiDetectionResult.probability}
                    label={answer.aiDetectionResult.label}
                  />
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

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
      return q?.type === "open-ended" && a.aiDetectionResult;
    })
  );
  const aiCount = openEndedAnswers.filter((a) => a.aiDetectionResult?.label === "ai").length;
  const uncertainCount = openEndedAnswers.filter((a) => a.aiDetectionResult?.label === "uncertain").length;

  return (
    <div className="max-w-3xl mx-auto p-8">
      <div className="flex items-center gap-3 mb-1">
        <Link href="/tests" className="text-sm text-gray-400 hover:text-black">
          ← My tests
        </Link>
      </div>

      <h1 className="text-2xl font-bold mt-3 mb-1">{test.title} — Results</h1>
      <p className="text-sm text-gray-500 mb-6">
        {test.questions.length} question{test.questions.length !== 1 ? "s" : ""}
        {test.timeLimit ? ` · ${test.timeLimit} min limit` : ""}
      </p>

      {/* Summary stats */}
      <div className="grid grid-cols-3 gap-3 mb-6">
        <div className="bg-white border rounded-lg p-4">
          <p className="text-2xl font-bold">{submissions.length}</p>
          <p className="text-sm text-gray-500 mt-0.5">submissions</p>
        </div>
        {openEndedAnswers.length > 0 && (
          <>
            <div className="bg-white border rounded-lg p-4">
              <p className="text-2xl font-bold text-red-600">{aiCount}</p>
              <p className="text-sm text-gray-500 mt-0.5">AI-flagged answers</p>
            </div>
            <div className="bg-white border rounded-lg p-4">
              <p className="text-2xl font-bold text-yellow-600">{uncertainCount}</p>
              <p className="text-sm text-gray-500 mt-0.5">uncertain answers</p>
            </div>
          </>
        )}
      </div>

      {submissions.length === 0 ? (
        <div className="text-center py-16 text-gray-500">
          <p>No submissions yet.</p>
          <p className="text-sm mt-2">
            Share your test link to collect responses.
          </p>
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
