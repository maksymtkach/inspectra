"use client";

import Link from "next/link";
import { Badge } from "@/components/ui";
import {
  formatDate,
  formatDuration,
} from "@/components/test-results/shared";
import { COMPLETION_REASON, SUBMISSION_REVIEW_STATUS } from "@core/constants";
import type { TestSubmission } from "@core/types";

function ReviewStatusBadge({ submission }: { submission: TestSubmission }) {
  if (submission.reviewStatus === SUBMISSION_REVIEW_STATUS.FULLY_CHECKED) {
    return <Badge variant="success">повністю перевірено</Badge>;
  }
  if (submission.reviewStatus === SUBMISSION_REVIEW_STATUS.PARTIALLY_CHECKED) {
    return <Badge variant="warning">частково перевірено</Badge>;
  }
  return <Badge variant="neutral">неперевірено</Badge>;
}

function CompletionBadge({
  reason,
}: {
  reason: TestSubmission["completionReason"];
}) {
  if (reason === COMPLETION_REASON.TIME_EXPIRED) {
    return <Badge variant="neutral">час вичерпано</Badge>;
  }
  if (reason === COMPLETION_REASON.STRICT_EXIT) {
    return <Badge variant="neutral">строгий вихід</Badge>;
  }
  return null;
}

export function ResultsSummaryCards({
  fullyChecked,
  partiallyChecked,
  totalSubmissions,
  unchecked,
}: {
  fullyChecked: number;
  partiallyChecked: number;
  totalSubmissions: number;
  unchecked: number;
}) {
  return (
    <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-4">
      <SummaryCard label="Усі спроби" value={totalSubmissions} valueClassName="text-slate-900" />
      <SummaryCard label="Повністю перевірено" value={fullyChecked} valueClassName="text-green-600" />
      <SummaryCard label="Частково перевірено" value={partiallyChecked} valueClassName="text-amber-600" />
      <SummaryCard label="Очікують перевірки" value={unchecked} valueClassName="text-slate-400" />
    </div>
  );
}

function SummaryCard({
  label,
  value,
  valueClassName,
}: {
  label: string;
  value: number;
  valueClassName: string;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
      <p className="text-xs text-slate-500">{label}</p>
      <p className={`mt-0.5 text-xl font-semibold tabular-nums ${valueClassName}`}>
        {value}
      </p>
    </div>
  );
}

export function ResultsSubmissionList({
  submissions,
  testId,
}: {
  submissions: TestSubmission[];
  testId: string;
}) {
  return (
    <div className="flex flex-col gap-2">
      {submissions.map((submission, index) => (
        <SubmissionRow
          key={submission.id}
          href={`/tests/${testId}/results/${submission.id}`}
          index={index}
          submission={submission}
        />
      ))}
    </div>
  );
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
  const scoreRatio =
    submission.maxScore > 0 ? submission.score / submission.maxScore : 0;
  const scoreColor =
    scoreRatio >= 0.75
      ? "text-green-600"
      : scoreRatio >= 0.5
        ? "text-yellow-600"
        : "text-red-600";

  return (
    <Link
      href={href}
      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 transition-colors hover:border-slate-300 hover:bg-neutral-50"
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-mono text-xs text-neutral-400">#{index + 1}</span>
        <span className="text-sm font-medium text-neutral-700">
          {formatDate(submission.submittedAt)}
        </span>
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
