"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { ApiClient } from "@/lib/api-client";
import { isAuthenticated } from "@/lib/auth-token";
import { Badge, Breadcrumbs, Button, SectionLabel } from "@/components/ui";
import type { Test, TestSubmission } from "@core/types";
import { COMPLETION_REASON, SUBMISSION_REVIEW_STATUS } from "@core/constants";

interface ResultsData {
  test: Test;
  submissions: TestSubmission[];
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

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

function ReviewStatusBadge({ submission }: { submission: TestSubmission }) {
  if (submission.reviewStatus === SUBMISSION_REVIEW_STATUS.FULLY_CHECKED) {
    return <Badge variant="success">повністю перевірено</Badge>;
  }
  if (submission.reviewStatus === SUBMISSION_REVIEW_STATUS.PARTIALLY_CHECKED) {
    return <Badge variant="warning">частково перевірено</Badge>;
  }
  return <Badge variant="neutral">неперевірено</Badge>;
}

function CompletionBadge({ reason }: { reason: TestSubmission["completionReason"] }) {
  if (reason === COMPLETION_REASON.TIME_EXPIRED) {
    return <Badge variant="neutral">час вичерпано</Badge>;
  }
  if (reason === COMPLETION_REASON.STRICT_EXIT) {
    return <Badge variant="neutral">строгий вихід</Badge>;
  }
  return null;
}

function SubmissionRow({
  submission,
  index,
  href,
}: {
  submission: TestSubmission;
  index: number;
  href: string;
}) {
  const scoreRatio = submission.maxScore > 0 ? submission.score / submission.maxScore : 0;
  const scoreColor = scoreRatio >= 0.75 ? "text-green-600" : scoreRatio >= 0.5 ? "text-yellow-600" : "text-red-600";

  return (
    <Link
      href={href}
      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 transition-colors hover:bg-neutral-50 hover:border-slate-300"
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-mono text-xs text-neutral-400">#{index + 1}</span>
        <span className="text-sm font-medium text-neutral-700">{formatDate(submission.submittedAt)}</span>
        <ReviewStatusBadge submission={submission} />
        <CompletionBadge reason={submission.completionReason} />
      </div>
      <div className="flex items-center gap-3 text-xs text-neutral-500">
        <span className={`font-semibold tabular-nums ${scoreColor}`}>
          {submission.score}/{submission.maxScore} б
        </span>
        <span className="text-neutral-300">·</span>
        <span>{formatDuration(submission.timeSpentSeconds)}</span>
        <span className="text-slate-300">›</span>
      </div>
    </Link>
  );
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default function ResultsPage() {
  const { id: testId } = useParams<{ id: string }>();
  const router = useRouter();

  const [data, setData] = useState<ResultsData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState("");

  function loadSubmissions(opts?: { silent?: boolean }) {
    if (opts?.silent) setIsRefreshing(true);
    ApiClient.tests
      .getSubmissions(testId)
      .then((loaded) => setData(loaded))
      .catch((e) => setError(e instanceof Error ? e.message : "Не вдалося завантажити результати"))
      .finally(() => { setIsLoading(false); setIsRefreshing(false); });
  }

  useEffect(() => {
    if (!isAuthenticated()) {
      router.push("/auth/login");
      return;
    }
    loadSubmissions();
  }, [router, testId]);

  const summary = useMemo(() => {
    if (!data) return { totalSubmissions: 0, fullyChecked: 0, partiallyChecked: 0, unchecked: 0 };
    return {
      totalSubmissions: data.submissions.length,
      fullyChecked: data.submissions.filter((s) => s.reviewStatus === SUBMISSION_REVIEW_STATUS.FULLY_CHECKED).length,
      partiallyChecked: data.submissions.filter((s) => s.reviewStatus === SUBMISSION_REVIEW_STATUS.PARTIALLY_CHECKED).length,
      unchecked: data.submissions.filter((s) => s.reviewStatus === SUBMISSION_REVIEW_STATUS.UNCHECKED && s.requiresManualReview).length,
    };
  }, [data]);

  if (isLoading) {
    return <div className="page-shell text-sm text-slate-400">Завантаження результатів...</div>;
  }
  if (error && !data) {
    return <div className="page-shell text-sm text-red-500">{error}</div>;
  }
  if (!data) return null;

  return (
    <div className="page-shell">
      <Breadcrumbs className="mb-5" items={[
        { label: "Тести", href: "/tests" },
        { label: data.test.title, href: `/tests/${testId}` },
        { label: "Здачі" },
      ]} />

      <div className="page-heading flex items-start justify-between gap-4">
        <div>
          <SectionLabel as="div" className="mb-1">Здачі та перевірка</SectionLabel>
          <h1 className="page-title">{data.test.title}</h1>
        </div>
        <Button variant="outline" size="sm" onClick={() => loadSubmissions({ silent: true })} disabled={isRefreshing}>
          {isRefreshing ? "..." : "Оновити"}
        </Button>
      </div>

      <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
          <p className="text-xs text-slate-500">Усі спроби</p>
          <p className="mt-0.5 text-xl font-semibold tabular-nums text-slate-900">
            {summary.totalSubmissions}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
          <p className="text-xs text-slate-500">Повністю перевірено</p>
          <p className="mt-0.5 text-xl font-semibold tabular-nums text-green-600">
            {summary.fullyChecked}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
          <p className="text-xs text-slate-500">Частково перевірено</p>
          <p className="mt-0.5 text-xl font-semibold tabular-nums text-amber-600">
            {summary.partiallyChecked}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
          <p className="text-xs text-slate-500">Очікують перевірки</p>
          <p className="mt-0.5 text-xl font-semibold tabular-nums text-slate-400">
            {summary.unchecked}
          </p>
        </div>
      </div>

      {data.submissions.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white px-6 py-12 text-center text-sm text-slate-400">
          Відповідей ще немає.
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {data.submissions.map((submission, index) => (
            <SubmissionRow
              key={submission.id}
              submission={submission}
              index={index}
              href={`/tests/${testId}/results/${submission.id}`}
            />
          ))}
        </div>
      )}
    </div>
  );
}
