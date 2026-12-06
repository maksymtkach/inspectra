"use client";

import Link from "next/link";
import { Button, Card, ConfirmModal, SectionLabel } from "@/components/ui";
import { formatDate, getShareUrl, pluralQuestions, totalPoints, type MySubmission, type TestsTab } from "@/components/tests/shared";
import type { Test } from "@core/types";

export function TestsPageHeader() {
  return (
    <div className="page-heading flex items-end justify-between gap-4">
      <h1 className="page-title">Тести</h1>
      <Link href="/tests/create">
        <Button variant="primary" size="sm">Створити тест</Button>
      </Link>
    </div>
  );
}

export function TestsSearchBar({
  onSearch,
  search,
  setSearch,
  isSearching,
}: {
  onSearch: () => void;
  search: string;
  setSearch: (value: string) => void;
  isSearching: boolean;
}) {
  return (
    <div className="mb-4 flex gap-2">
      <input
        type="text"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && onSearch()}
        placeholder="Пошук за назвою, описом або автором..."
        className="flex-1 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-teal-400 focus:outline-none focus:ring-2 focus:ring-teal-100"
      />
      <Button variant="outline" size="sm" onClick={onSearch} disabled={isSearching}>
        {isSearching ? "..." : "Знайти"}
      </Button>
    </div>
  );
}

export function TestsTabs({
  allCount,
  mineCount,
  submissionsCount,
  tab,
  onTabChange,
}: {
  allCount: number;
  mineCount: number;
  submissionsCount: number;
  tab: TestsTab;
  onTabChange: (tab: TestsTab) => void;
}) {
  function renderTab(nextTab: TestsTab, label: string, count: number) {
    return (
      <button
        onClick={() => onTabChange(nextTab)}
        className={`rounded-lg px-3 py-1.5 text-sm transition-colors ${
          tab === nextTab
            ? "bg-teal-50 font-medium text-teal-700"
            : "text-slate-500 hover:bg-slate-100 hover:text-slate-900"
        }`}
      >
        {label}
        <span className={`ml-1.5 text-xs ${tab === nextTab ? "text-teal-400" : "text-slate-400"}`}>
          {count}
        </span>
      </button>
    );
  }

  return (
    <div className="mb-6 flex items-center gap-1 border-b border-slate-100 pb-3">
      {renderTab("all", "Всі тести", allCount)}
      {renderTab("mine", "Мої", mineCount)}
      {renderTab("submissions", "Мої здачі", submissionsCount)}
    </div>
  );
}

export function TestsError({ error }: { error: string }) {
  if (!error) return null;

  return (
    <div className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
      {error}
    </div>
  );
}

export function DeleteTestModal({
  confirmTest,
  onCancel,
  onConfirm,
}: {
  confirmTest: Test | null;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <ConfirmModal
      open={!!confirmTest}
      title="Видалити тест?"
      message={confirmTest ? `"${confirmTest.title}" буде видалено назавжди. Цю дію не можна скасувати.` : ""}
      onConfirm={onConfirm}
      onCancel={onCancel}
    />
  );
}

export function TestsEmptyState({
  tab,
}: {
  tab: TestsTab;
}) {
  return (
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
  );
}

export function SubmissionsEmptyState({ hasSubmissions }: { hasSubmissions: boolean }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 py-20 text-center">
      <p className="text-sm font-medium text-slate-500">
        {hasSubmissions ? "Нічого не знайдено" : "Здач ще немає"}
      </p>
      {!hasSubmissions && (
        <p className="mt-1 text-xs text-slate-400">Пройдіть тест за посиланням від викладача</p>
      )}
    </div>
  );
}

export function SubmissionList({ submissions }: { submissions: MySubmission[] }) {
  return (
    <div className="flex flex-col gap-2">
      {submissions.map((submission) => {
        const pending = submission.requiresManualReview && submission.reviewStatus !== "fully-checked";

        return (
          <Card key={submission.id} padding="none">
            <div className="flex items-center justify-between gap-4 px-5 py-4">
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium text-neutral-950">{submission.testTitle}</p>
                <p className="mt-0.5 text-xs text-neutral-400">{formatDate(submission.submittedAt)}</p>
              </div>
              <div className="flex shrink-0 items-center gap-3">
                {pending && (
                  <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs text-amber-700">
                    очікує перевірки
                  </span>
                )}
                <span className="font-mono text-sm font-semibold text-neutral-700">
                  {submission.maxScore > 0 ? `${submission.score} / ${submission.maxScore}` : "—"}
                </span>
              </div>
            </div>
          </Card>
        );
      })}
    </div>
  );
}

export function TestCardsList({
  tests,
  userId,
  deletingId,
  copiedId,
  onAskDelete,
  onCopyLink,
}: {
  tests: Test[];
  userId: string | null;
  deletingId: string | null;
  copiedId: string | null;
  onAskDelete: (test: Test) => void;
  onCopyLink: (testId: string) => void;
}) {
  return (
    <div className="flex flex-col gap-3">
      {tests.map((test) => {
        const isOwner = test.ownerId === userId;

        return (
          <Card key={test.id} padding="none" className="transition-colors hover:border-neutral-300">
            <div className="flex items-start justify-between gap-5 p-5">
              <Link href={`/tests/${test.id}`} className="min-w-0 flex-1">
                <h2 className="text-base font-semibold tracking-tight text-neutral-950 hover:underline">
                  {test.title}
                </h2>
                {test.description && (
                  <p className="mt-0.5 truncate text-sm text-neutral-500">{test.description}</p>
                )}
                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  {test.ownerName && (
                    <span className="text-xs text-neutral-400">{test.ownerName}</span>
                  )}
                  <span className="text-neutral-200">·</span>
                  <SectionLabel>{pluralQuestions(test.questions.length)}</SectionLabel>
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

              <div className="flex shrink-0 items-center gap-2">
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
                    <Button variant="outline" size="sm" onClick={() => onCopyLink(test.id)}>
                      {copiedId === test.id ? "Скопійовано!" : "Посилання"}
                    </Button>
                    <Button
                      variant="danger"
                      size="sm"
                      onClick={() => onAskDelete(test)}
                      disabled={deletingId === test.id}
                    >
                      {deletingId === test.id ? "..." : "Видалити"}
                    </Button>
                  </>
                ) : (
                  <Button variant="outline" size="sm" onClick={() => onCopyLink(test.id)}>
                    {copiedId === test.id ? "Скопійовано!" : "Посилання"}
                  </Button>
                )}
              </div>
            </div>
          </Card>
        );
      })}
    </div>
  );
}
