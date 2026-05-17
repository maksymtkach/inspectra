"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BookOpen, Copy, Download, Plus, Trash2, Upload } from "lucide-react";
import { ApiClient } from "@/lib/api-client";
import { isAuthenticated, getUserId } from "@/lib/auth-token";
import { Button, Card, SectionLabel, ConfirmModal } from "@/components/ui";
import type { FlashcardFace, FlashcardSet } from "@core/types";

type Tab = "all" | "mine";

function pluralCards(n: number) {
  if (n === 1) return "1 картка";
  if (n >= 2 && n <= 4) return `${n} картки`;
  return `${n} карток`;
}

function exportSet(set: FlashcardSet) {
  const lines = set.cards.map((card) =>
    card.faces.map((f: FlashcardFace) => f.content).join("\t")
  );
  const blob = new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${set.title.replace(/[^\w\s-]/g, "")}.txt`;
  a.click();
  URL.revokeObjectURL(url);
}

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
        open={!!confirmSet}
        title="Видалити набір?"
        message={confirmSet ? `"${confirmSet.title}" буде видалено назавжди. Цю дію не можна скасувати.` : ""}
        onConfirm={confirmDelete}
        onCancel={() => setConfirmSet(null)}
      />

      <div className="page-heading flex items-end justify-between gap-4">
        <h1 className="page-title">Картки</h1>
        <div className="flex items-center gap-2 shrink-0">
          <Link href="/flashcards/import">
            <Button variant="outline" size="sm">
              <Upload size={13} className="mr-1.5" />
              Імпорт
            </Button>
          </Link>
          <Link href="/flashcards/create">
            <Button variant="primary" size="sm">
              <Plus size={14} className="mr-1.5" />
              Створити набір
            </Button>
          </Link>
        </div>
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
        {tabBtn("all", "Всі набори", allSets.length)}
        {tabBtn("mine", "Мої", mySets.length)}
      </div>

      {error && (
        <div className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>
      )}

      {tabSets.length === 0 && !error && (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 py-20 text-center">
          <BookOpen size={32} className="mb-4 text-slate-300" />
          <p className="text-sm font-medium text-neutral-500 mb-1">
            {tab === "mine" ? "Ви ще не створили жодного набору" : "Наборів ще немає"}
          </p>
          {tab === "mine" && (
            <div className="flex gap-2 mt-4">
              <Link href="/flashcards/import">
                <Button variant="outline" size="sm"><Upload size={13} className="mr-1.5" />Імпорт</Button>
              </Link>
              <Link href="/flashcards/create">
                <Button variant="primary" size="sm">Створити набір</Button>
              </Link>
            </div>
          )}
        </div>
      )}

      <div className="flex flex-col gap-2">
        {tabSets.map((set) => {
          const isOwner = set.ownerId === userId;
          return (
            <Card key={set.id} padding="none" className="group hover:border-neutral-300 transition-colors">
              <div className="flex items-center gap-4 px-5 py-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-slate-100 bg-slate-50 font-mono text-sm font-medium text-slate-600">
                  {set.cards.length}
                </div>

                <Link href={`/flashcards/${set.id}`} className="flex-1 min-w-0">
                  <p className="font-medium text-neutral-950 group-hover:underline truncate">{set.title}</p>
                  <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                    {set.ownerName && (
                      <span className="text-xs text-neutral-400">{set.ownerName}</span>
                    )}
                    {set.description && (
                      <>
                        <span className="text-neutral-300 text-xs">·</span>
                        <span className="text-xs text-neutral-400 truncate">{set.description}</span>
                      </>
                    )}
                  </div>
                  <p className="text-xs text-neutral-400 mt-0.5">{pluralCards(set.cards.length)}</p>
                </Link>

                <div className="flex items-center gap-1 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                  <Link href={`/flashcards/${set.id}/study/flashcards`}>
                    <Button variant="outline" size="sm">Вчити</Button>
                  </Link>
                  {isOwner && (
                    <>
                      <button
                        onClick={() => handleDuplicate(set)}
                        disabled={duplicatingId === set.id}
                        title="Дублювати"
                        className="p-2 text-neutral-400 hover:text-neutral-950 transition-colors disabled:opacity-40"
                      >
                        <Copy size={14} />
                      </button>
                      <button
                        onClick={() => exportSet(set)}
                        title="Експорт"
                        className="p-2 text-neutral-400 hover:text-neutral-950 transition-colors"
                      >
                        <Download size={14} />
                      </button>
                      <button
                        onClick={() => setConfirmSet(set)}
                        disabled={deletingId === set.id}
                        title="Видалити"
                        className="p-2 text-red-400 hover:text-red-600 transition-colors disabled:opacity-40"
                      >
                        <Trash2 size={14} />
                      </button>
                    </>
                  )}
                </div>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
