"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ApiClient } from "@/lib/api-client";
import { isAuthenticated } from "@/lib/auth-token";
import { Button, Card, SectionLabel } from "@/components/ui";
import type { Test } from "@core/types";

function getShareUrl(testId: string) {
  if (typeof window !== "undefined") {
    return `${window.location.origin}/tests/${testId}`;
  }
  return `/tests/${testId}`;
}

function pluralQuestions(n: number) {
  if (n === 1) return "1 питання";
  if (n >= 2 && n <= 4) return `${n} питання`;
  return `${n} питань`;
}

function pluralSubmissions(n: number) {
  if (n === 1) return "1 відповідь";
  if (n >= 2 && n <= 4) return `${n} відповіді`;
  return `${n} відповідей`;
}

function totalPoints(test: Test) {
  return test.questions.reduce((sum, question) => sum + question.points, 0);
}

function hasManualReviewQuestions(test: Test) {
  return test.questions.some(
    (question) => question.type === "short-text" || question.type === "open-ended"
  );
}

export default function TestsPage() {
  const router = useRouter();
  const [tests, setTests] = useState<Test[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    if (!isAuthenticated()) {
      router.push("/auth/login");
      return;
    }

    ApiClient.tests
      .getAll()
      .then(setTests)
      .catch((err) => setError(err instanceof Error ? err.message : "Помилка завантаження"))
      .finally(() => setIsLoading(false));
  }, [router]);

  async function handleDelete(test: Test) {
    if (!confirm(`Видалити "${test.title}"? Цю дію не можна скасувати.`)) return;
    setDeletingId(test.id);
    try {
      await ApiClient.tests.delete(test.id);
      setTests((prev) => prev.filter((t) => t.id !== test.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Помилка видалення");
    } finally {
      setDeletingId(null);
    }
  }

  async function handleCopyLink(testId: string) {
    const url = getShareUrl(testId);
    await navigator.clipboard.writeText(url).catch(() => {});
    setCopiedId(testId);
    setTimeout(() => setCopiedId(null), 2000);
  }

  if (isLoading) {
    return <div className="p-8 text-neutral-400 text-sm">Завантаження...</div>;
  }

  return (
    <div className="page-shell">
      <div className="page-heading flex items-end justify-between gap-4">
        <div>
          <SectionLabel as="div" className="mb-1">Мої тести</SectionLabel>
          <h1 className="page-title">Тести</h1>
          <p className="page-intro">
            Створюйте нові сценарії оцінювання, відкривайте посилання для респондентів і переходьте до результатів без зайвих проміжних екранів.
          </p>
        </div>
        <Link href="/tests/create">
          <Button variant="primary" size="sm">Створити тест</Button>
        </Link>
      </div>

      {error && (
        <div className="mb-4 p-3 border border-red-200 bg-red-50 text-red-700 text-sm">
          {error}
        </div>
      )}

      {tests.length === 0 && !error && (
        <div className="text-center py-16 text-neutral-400">
          <p className="mb-4 text-sm">Тестів ще немає.</p>
          <Link href="/tests/create" className="text-sm underline text-neutral-500 hover:text-neutral-950">
            Створити перший тест
          </Link>
        </div>
      )}

      <div className="flex flex-col gap-3">
        {tests.map((test) => (
          <Card key={test.id} padding="none" className="hover:border-neutral-400 transition-colors">
            <div className="flex items-start justify-between gap-5 p-5">
              <Link href={`/tests/${test.id}`} className="flex-1 min-w-0">
                <h2 className="text-lg font-medium tracking-[-0.02em] text-neutral-950 hover:underline">{test.title}</h2>
                {test.description && (
                  <p className="mt-1 text-sm text-neutral-500 truncate">{test.description}</p>
                )}
                <div className="mt-3 flex items-center gap-3 flex-wrap">
                  <SectionLabel as="div">{pluralQuestions(test.questions.length)}</SectionLabel>
                  {test.submissionCount !== undefined && (
                    <SectionLabel as="div">{pluralSubmissions(test.submissionCount)}</SectionLabel>
                  )}
                  {test.timeLimit && (
                    <span className="font-mono text-xs text-neutral-400 border border-neutral-200 px-1.5 py-0.5">
                      {test.timeLimit} хв
                    </span>
                  )}
                  <span className="font-mono text-xs text-neutral-400 border border-neutral-200 px-1.5 py-0.5">
                    {totalPoints(test)} балів
                  </span>
                  {hasManualReviewQuestions(test) && (
                    <span className="font-mono text-xs text-neutral-400 border border-neutral-200 px-1.5 py-0.5">
                      ручна перевірка
                    </span>
                  )}
                  {test.shuffleQuestions && (
                    <span className="font-mono text-xs text-neutral-400 border border-neutral-200 px-1.5 py-0.5">
                      перемішано
                    </span>
                  )}
                  {test.strictModeEnabled && (
                    <span className="font-mono text-xs text-red-700 border border-red-200 bg-red-50 px-1.5 py-0.5">
                      strict
                    </span>
                  )}
                </div>
              </Link>

              <div className="flex items-center gap-2 shrink-0">
                {(test.submissionCount ?? 0) > 0 && (
                  <Link href={`/tests/${test.id}/results`}>
                    <Button variant="outline" size="sm">Результати</Button>
                  </Link>
                )}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleCopyLink(test.id)}
                >
                  {copiedId === test.id ? "Скопійовано!" : "Копіювати посилання"}
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() => handleDelete(test)}
                  disabled={deletingId === test.id}
                >
                  {deletingId === test.id ? "..." : "Видалити"}
                </Button>
              </div>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
