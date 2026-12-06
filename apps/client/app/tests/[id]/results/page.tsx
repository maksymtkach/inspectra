"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { ApiClient } from "@/lib/api-client";
import { isAuthenticated } from "@/lib/auth-token";
import {
  ResultsSubmissionList,
  ResultsSummaryCards,
} from "@/components/test-results/results-list";
import { Breadcrumbs, Button, SectionLabel } from "@/components/ui";
import type { Test, TestSubmission } from "@core/types";
import { SUBMISSION_REVIEW_STATUS } from "@core/constants";

interface ResultsData {
  test: Test;
  submissions: TestSubmission[];
}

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

      <ResultsSummaryCards {...summary} />

      {data.submissions.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white px-6 py-12 text-center text-sm text-slate-400">
          Відповідей ще немає.
        </div>
      ) : (
        <ResultsSubmissionList submissions={data.submissions} testId={testId} />
      )}
    </div>
  );
}
