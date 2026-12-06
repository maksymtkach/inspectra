"use client";

import type { TestSubmission } from "@core/types";
import {
  formatDate,
  formatDuration,
  getCompletionBadgeLabel,
  getReviewStatusLabel,
  getScoreColor,
} from "@/components/test-results/shared";

export function SubmissionSummary({
  submission,
}: {
  submission: TestSubmission;
}) {
  const completionBadge = getCompletionBadgeLabel(submission);
  const reviewStatusLabel = getReviewStatusLabel(submission);
  const scoreColor = getScoreColor(submission);

  return (
    <div className="mb-5 grid grid-cols-2 gap-2 md:grid-cols-4">
      <div className="rounded-xl border border-slate-200 bg-white px-3 py-2.5">
        <p className="text-xs text-slate-500">Статус перевірки</p>
        <p className="mt-0.5 text-sm font-medium text-slate-800">
          {reviewStatusLabel}
        </p>
      </div>
      <div className="rounded-xl border border-slate-200 bg-white px-3 py-2.5">
        <p className="text-xs text-slate-500">Результат</p>
        <p className={`mt-0.5 text-sm font-medium tabular-nums ${scoreColor}`}>
          {submission.score}/{submission.maxScore} б
        </p>
      </div>
      <div className="rounded-xl border border-slate-200 bg-white px-3 py-2.5">
        <p className="text-xs text-slate-500">Тривалість</p>
        <p className="mt-0.5 text-sm font-medium text-slate-800">
          {formatDuration(submission.timeSpentSeconds)}
        </p>
      </div>
      <div className="rounded-xl border border-slate-200 bg-white px-3 py-2.5">
        <p className="text-xs text-slate-500">Здано</p>
        <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-sm font-medium text-slate-800">
          {formatDate(submission.submittedAt)}
          {completionBadge && (
            <span className="rounded-full border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-xs text-slate-500">
              {completionBadge}
            </span>
          )}
        </p>
      </div>
    </div>
  );
}
