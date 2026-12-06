"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ApiClient } from "@/lib/api-client";
import { isAuthenticated, getUserId } from "@/lib/auth-token";
import {
  FlashcardsEmptyState,
  FlashcardsHeader,
  FlashcardsSearch,
  FlashcardsSetList,
  FlashcardsTabs,
} from "@/components/flashcards-list/sections";
import { type Tab } from "@/components/flashcards-list/shared";
import type { FlashcardSet } from "@core/types";

export default function FlashcardsPage() {
  const router = useRouter();
  const [allSets, setAllSets] = useState<FlashcardSet[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<Tab>("all");
  const [search, setSearch] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [duplicatingId, setDuplicatingId] = useState<string | null>(null);
  const [confirmSet, setConfirmSet] = useState<FlashcardSet | null>(null);
  const [userId, setUserId] = useState<string | null>(null);

  useEffect(() => {
    if (!isAuthenticated()) {
      router.push("/auth/login");
      return;
    }
    setUserId(getUserId());
    ApiClient.flashcardSets
      .getAllPublic()
      .then(setAllSets)
      .catch((err) => setError(err instanceof Error ? err.message : "Помилка завантаження"))
      .finally(() => setIsLoading(false));
  }, [router]);

  async function handleSearch() {
    setIsSearching(true);
    setError("");
    ApiClient.flashcardSets
      .getAllPublic(search.trim() || undefined)
      .then(setAllSets)
      .catch((err) => setError(err instanceof Error ? err.message : "Помилка пошуку"))
      .finally(() => setIsSearching(false));
  }

  async function confirmDelete() {
    if (!confirmSet) return;
    const set = confirmSet;
    setConfirmSet(null);
    setDeletingId(set.id);
    try {
      await ApiClient.flashcardSets.delete(set.id);
      setAllSets((prev) => prev.filter((s) => s.id !== set.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Помилка видалення");
    } finally {
      setDeletingId(null);
    }
  }

  async function handleDuplicate(set: FlashcardSet) {
    setDuplicatingId(set.id);
    try {
      const copy = await ApiClient.flashcardSets.duplicate(set.id);
      setAllSets((prev) => [copy, ...prev]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Помилка дублювання");
    } finally {
      setDuplicatingId(null);
    }
  }

  if (isLoading) return <div className="p-8 text-neutral-400 text-sm">Завантаження...</div>;

  const mySets = allSets.filter((s) => s.ownerId === userId);
  const tabSets = tab === "mine" ? mySets : allSets;

  return (
    <div className="page-shell">
      <FlashcardsHeader />

      <FlashcardsSearch
        isSearching={isSearching}
        onSearch={handleSearch}
        onSearchChange={setSearch}
        search={search}
      />

      <FlashcardsTabs
        allCount={allSets.length}
        mineCount={mySets.length}
        onTabChange={setTab}
        tab={tab}
      />

      {error && (
        <div className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>
      )}

      {tabSets.length === 0 && !error && (
        <FlashcardsEmptyState tab={tab} />
      )}

      <FlashcardsSetList
        confirmSet={confirmSet}
        deletingId={deletingId}
        duplicatingId={duplicatingId}
        onCloseConfirm={() => setConfirmSet(null)}
        onConfirmDelete={() => void confirmDelete()}
        onDuplicate={(set) => void handleDuplicate(set)}
        onRequestDelete={setConfirmSet}
        sets={tabSets}
        userId={userId}
      />
    </div>
  );
}
