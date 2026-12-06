"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { ApiClient } from "@/lib/api-client";
import { isAuthenticated } from "@/lib/auth-token";
import { AnswerReviewCard } from "@/components/test-results/answer-review-card";
import {
  formatDate,
  type ReviewDraftMap,
} from "@/components/test-results/shared";
import { SubmissionSummary } from "@/components/test-results/submission-summary";
import { Breadcrumbs, SectionLabel } from "@/components/ui";
import { MANUAL_REVIEW_STATUS } from "@core/constants";
import type { Test, TestSubmission } from "@core/types";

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

      <SubmissionSummary submission={submission} />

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
