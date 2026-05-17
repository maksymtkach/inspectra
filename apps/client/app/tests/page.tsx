"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ApiClient } from "@/lib/api-client";
import { isAuthenticated, getUserId } from "@/lib/auth-token";
import { Button, Card, SectionLabel, ConfirmModal } from "@/components/ui";
import type { Test, TestSubmission } from "@core/types";

type MySubmission = TestSubmission & { testTitle: string };
type Tab = "all" | "mine" | "submissions";

function pluralQuestions(n: number) {
  if (n === 1) return "1 питання";
  if (n >= 2 && n <= 4) return `${n} питання`;
  return `${n} питань`;
}

function formatDate(date: Date | string) {
  return new Date(date).toLocaleDateString("uk-UA", { day: "numeric", month: "short", year: "numeric" });
}

function totalPoints(test: Test) {
  return test.questions.reduce((sum, q) => sum + q.points, 0);
}

function getShareUrl(testId: string) {
  if (typeof window !== "undefined") return `${window.location.origin}/tests/${testId}`;
  return `/tests/${testId}`;
}

export default function TestsPage() {
  const router = useRouter();
  const [allTests, setAllTests] = useState<Test[]>([]);
  const [myTests, setMyTests] = useState<Test[]>([]);
  const [mySubmissions, setMySubmissions] = useState<MySubmission[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<Tab>("all");
  const [search, setSearch] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmTest, setConfirmTest] = useState<Test | null>(null);
  const [userId, setUserId] = useState<string | null>(null);

  useEffect(() => {
    if (!isAuthenticated()) {
      router.push("/auth/login");
      return;
    }
    setUserId(getUserId());
    Promise.all([
      ApiClient.tests.getAllPublic(),
      ApiClient.tests.getAll(),
      ApiClient.tests.getMySubmissions().catch(() => [] as MySubmission[]),
    ]).then(([publicTests, ownTests, subs]) => {
      setAllTests(publicTests);
      setMyTests(ownTests);
      setMySubmissions(subs);
    }).catch((err) => setError(err instanceof Error ? err.message : "Помилка завантаження"))
      .finally(() => setIsLoading(false));
  }, [router]);

  async function handleSearch() {
    setIsSearching(true);
    setError("");
    ApiClient.tests
      .getAllPublic(search.trim() || undefined)
      .then(setAllTests)
      .catch((err) => setError(err instanceof Error ? err.message : "Помилка пошуку"))
      .finally(() => setIsSearching(false));
  }

  async function confirmDelete() {
    if (!confirmTest) return;
    const test = confirmTest;
    setConfirmTest(null);
    setDeletingId(test.id);
    try {
      await ApiClient.tests.delete(test.id);
      setAllTests((prev) => prev.filter((t) => t.id !== test.id));
      setMyTests((prev) => prev.filter((t) => t.id !== test.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Помилка видалення");
    } finally {
      setDeletingId(null);
    }
  }

  async function handleCopyLink(testId: string) {
    await navigator.clipboard.writeText(getShareUrl(testId)).catch(() => {});
    setCopiedId(testId);
    setTimeout(() => setCopiedId(null), 2000);
  }

  if (isLoading) return <div className="p-8 text-neutral-400 text-sm">Завантаження...</div>;

  const tabTests = tab === "mine" ? myTests : allTests;
  const query = search.toLowerCase().trim();
  const filteredSubmissions = mySubmissions.filter(
    (s) => !query || s.testTitle.toLowerCase().includes(query)
  );

  const tabBtn = (t: Tab, label: string, count?: number) => (
    <button
      onClick={() => setTab(t)}
      className={`px-3 py-1.5 text-sm rounded-lg transition-colors ${
        tab === t
          ? "bg-teal-50 text-teal-700 font-medium"
          : "text-slate-500 hover:text-slate-900 hover:bg-slate-100"
      }`}
    >
      {label}
      {count !== undefined && (
        <span className={`ml-1.5 text-xs ${tab === t ? "text-teal-400" : "text-slate-400"}`}>
          {count}
        </span>
      )}
    </button>
  );

  return (
    <div className="page-shell">
      <ConfirmModal
        open={!!confirmTest}
        title="Видалити тест?"
        message={confirmTest ? `"${confirmTest.title}" буде видалено назавжди. Цю дію не можна скасувати.` : ""}
        onConfirm={confirmDelete}
        onCancel={() => setConfirmTest(null)}
      />

      <div className="page-heading flex items-end justify-between gap-4">
        <h1 className="page-title">Тести</h1>
        <Link href="/tests/create">
          <Button variant="primary" size="sm">Створити тест</Button>
        </Link>
      </div>

      {/* Search */}
      <div className="flex gap-2 mb-4">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleSearch()}
          placeholder="Пошук за назвою, описом або автором..."
          className="flex-1 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-teal-400 focus:outline-none focus:ring-2 focus:ring-teal-100"
        />
        <Button variant="outline" size="sm" onClick={handleSearch} disabled={isSearching}>
          {isSearching ? "..." : "Знайти"}
        </Button>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 mb-6 border-b border-slate-100 pb-3">
        {tabBtn("all", "Всі тести", allTests.length)}
        {tabBtn("mine", "Мої", myTests.length)}
        {tabBtn("submissions", "Мої здачі", mySubmissions.length)}
      </div>

      {error && (
        <div className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>
      )}

      {/* Submissions tab */}
      {tab === "submissions" && (
        <>
          {filteredSubmissions.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 py-20 text-center">
              <p className="text-sm font-medium text-slate-500">{mySubmissions.length === 0 ? "Здач ще немає" : "Нічого не знайдено"}</p>
              {mySubmissions.length === 0 && <p className="text-xs text-slate-400 mt-1">Пройдіть тест за посиланням від викладача</p>}
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {filteredSubmissions.map((s) => {
                const pending = s.requiresManualReview && s.reviewStatus !== "fully_checked";
                return (
                  <Card key={s.id} padding="none">
                    <div className="flex items-center justify-between gap-4 px-5 py-4">
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-neutral-950 truncate">{s.testTitle}</p>
                        <p className="text-xs text-neutral-400 mt-0.5">{formatDate(s.submittedAt)}</p>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        {pending && (
                          <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs text-amber-700">
                            очікує перевірки
                          </span>
                        )}
                        <span className="font-mono text-sm font-semibold text-neutral-700">
                          {s.maxScore > 0 ? `${s.score} / ${s.maxScore}` : "—"}
                        </span>
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* All / Mine tests tab */}
      {tab !== "submissions" && (
        <>
          {tabTests.length === 0 && !error && (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 py-20 text-center">
              <p className="mb-1 text-sm font-medium text-slate-500">
                {tab === "mine" ? "Ви ще не створили жодного тесту" : "Тестів ще немає"}
              </p>
              {tab === "mine" && (
                <Link href="/tests/create" className="mt-4">
                  <Button variant="primary" size="sm">Створити тест</Button>
                </Link>
              )}
            </div>
          )}

          <div className="flex flex-col gap-3">
            {tabTests.map((test) => {
              const isOwner = test.ownerId === userId;
              return (
                <Card key={test.id} padding="none" className="hover:border-neutral-300 transition-colors">
                  <div className="flex items-start justify-between gap-5 p-5">
                    <Link href={`/tests/${test.id}`} className="flex-1 min-w-0">
                      <h2 className="text-base font-semibold tracking-tight text-neutral-950 hover:underline">
                        {test.title}
                      </h2>
                      {test.description && (
                        <p className="mt-0.5 text-sm text-neutral-500 truncate">{test.description}</p>
                      )}
                      <div className="mt-2.5 flex items-center gap-2 flex-wrap">
                        {test.ownerName && (
                          <span className="text-xs text-neutral-400">{test.ownerName}</span>
                        )}
                        <span className="text-neutral-200">·</span>
                        <SectionLabel as="span">{pluralQuestions(test.questions.length)}</SectionLabel>
                        <span className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-xs text-slate-500">
                          {totalPoints(test)} балів
                        </span>
                        {test.timeLimit && (
                          <span className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-xs text-slate-500">
                            {test.timeLimit} хв
                          </span>
                        )}
                        {test.strictModeEnabled && (
                          <span className="rounded-full border border-red-200 bg-red-50 px-2 py-0.5 font-mono text-xs text-red-700">
                            контроль вкладок
                          </span>
                        )}
                        {test.isPublic ? (
                          <span className="rounded-full border border-teal-200 bg-teal-50 px-2 py-0.5 font-mono text-xs text-teal-700">
                            публічний
                          </span>
                        ) : (
                          <span className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-xs text-slate-400">
                            приватний
                          </span>
                        )}
                      </div>
                    </Link>

                    <div className="flex items-center gap-2 shrink-0">
                      {isOwner ? (
                        <>
                          <Link href={`/tests/${test.id}/edit`}>
                            <Button variant="outline" size="sm">Редагувати</Button>
                          </Link>
                          {(test.submissionCount ?? 0) > 0 && (
                            <Link href={`/tests/${test.id}/results`}>
                              <Button variant="outline" size="sm">
                                Здачі
                                <span className="ml-1 text-xs text-slate-400">{test.submissionCount}</span>
                              </Button>
                            </Link>
                          )}
                          <Button variant="outline" size="sm" onClick={() => handleCopyLink(test.id)}>
                            {copiedId === test.id ? "Скопійовано!" : "Посилання"}
                          </Button>
                          <Button variant="danger" size="sm" onClick={() => setConfirmTest(test)} disabled={deletingId === test.id}>
                            {deletingId === test.id ? "..." : "Видалити"}
                          </Button>
                        </>
                      ) : (
                        <Button variant="outline" size="sm" onClick={() => handleCopyLink(test.id)}>
                          {copiedId === test.id ? "Скопійовано!" : "Посилання"}
                        </Button>
                      )}
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
