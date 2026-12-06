"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ApiClient } from "@/lib/api-client";
import { isAuthenticated, getUserId } from "@/lib/auth-token";
import {
  DeleteTestModal,
  SubmissionList,
  SubmissionsEmptyState,
  TestCardsList,
  TestsEmptyState,
  TestsError,
  TestsPageHeader,
  TestsSearchBar,
  TestsTabs,
} from "@/components/tests/tests-page-sections";
import { getShareUrl, type MySubmission, type TestsTab } from "@/components/tests/shared";
import type { Test } from "@core/types";

export default function TestsPage() {
  const router = useRouter();
  const [allTests, setAllTests] = useState<Test[]>([]);
  const [myTests, setMyTests] = useState<Test[]>([]);
  const [mySubmissions, setMySubmissions] = useState<MySubmission[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<TestsTab>("all");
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

  return (
    <div className="page-shell">
      <DeleteTestModal
        confirmTest={confirmTest}
        onConfirm={confirmDelete}
        onCancel={() => setConfirmTest(null)}
      />

      <TestsPageHeader />
      <TestsSearchBar
        onSearch={handleSearch}
        search={search}
        setSearch={setSearch}
        isSearching={isSearching}
      />
      <TestsTabs
        allCount={allTests.length}
        mineCount={myTests.length}
        submissionsCount={mySubmissions.length}
        tab={tab}
        onTabChange={setTab}
      />
      <TestsError error={error} />

      {tab === "submissions" && (
        <>
          {filteredSubmissions.length === 0 ? (
            <SubmissionsEmptyState hasSubmissions={mySubmissions.length > 0} />
          ) : (
            <SubmissionList submissions={filteredSubmissions} />
          )}
        </>
      )}

      {tab !== "submissions" && (
        <>
          {tabTests.length === 0 && !error && (
            <TestsEmptyState tab={tab} />
          )}

          <TestCardsList
            tests={tabTests}
            userId={userId}
            deletingId={deletingId}
            copiedId={copiedId}
            onAskDelete={setConfirmTest}
            onCopyLink={handleCopyLink}
          />
        </>
      )}
    </div>
  );
}
