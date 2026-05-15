"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BookOpen, Copy, Download, Plus, Trash2, Upload } from "lucide-react";
import { ApiClient } from "@/lib/api-client";
import { isAuthenticated } from "@/lib/auth-token";
import { Button, Card, SectionLabel } from "@/components/ui";
import type { FlashcardFace, FlashcardSet } from "@core/types";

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
  const [sets, setSets] = useState<FlashcardSet[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [duplicatingId, setDuplicatingId] = useState<string | null>(null);

  useEffect(() => {
    if (!isAuthenticated()) {
      router.push("/auth/login");
      return;
    }
    ApiClient.flashcardSets
      .getAll()
      .then(setSets)
      .catch((err) => setError(err instanceof Error ? err.message : "Помилка завантаження"))
      .finally(() => setIsLoading(false));
  }, [router]);

  async function handleDelete(set: FlashcardSet) {
    if (!confirm(`Видалити "${set.title}"? Цю дію не можна скасувати.`)) return;
    setDeletingId(set.id);
    try {
      await ApiClient.flashcardSets.delete(set.id);
      setSets((prev) => prev.filter((s) => s.id !== set.id));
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
      setSets((prev) => [copy, ...prev]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Помилка дублювання");
    } finally {
      setDuplicatingId(null);
    }
  }

  if (isLoading) return <div className="p-8 text-neutral-400 text-sm">Завантаження...</div>;

  return (
    <div className="page-shell">
      <div className="page-heading flex items-end justify-between gap-4">
        <div>
          <SectionLabel as="div" className="mb-1">Мої набори</SectionLabel>
          <h1 className="page-title">Картки</h1>
          <p className="page-intro">
            Створюйте набори карток та практикуйтесь у 5 режимах — перегортання, навчання, написання, matching і тест.
          </p>
        </div>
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

      {error && (
        <div className="mb-4 p-3 border border-red-200 bg-red-50 text-red-700 text-sm">{error}</div>
      )}

      {sets.length === 0 && !error && (
        <div className="flex flex-col items-center justify-center py-20 text-center border border-dashed border-neutral-200">
          <BookOpen size={32} className="text-neutral-300 mb-4" />
          <p className="text-sm font-medium text-neutral-500 mb-1">Наборів ще немає</p>
          <p className="text-xs text-neutral-400 mb-5">Створіть перший набір або імпортуйте з Quizlet</p>
          <div className="flex gap-2">
            <Link href="/flashcards/import">
              <Button variant="outline" size="sm">
                <Upload size={13} className="mr-1.5" />
                Імпорт
              </Button>
            </Link>
            <Link href="/flashcards/create">
              <Button variant="primary" size="sm">Створити набір</Button>
            </Link>
          </div>
        </div>
      )}

      <div className="flex flex-col gap-2">
        {sets.map((set) => (
          <Card key={set.id} padding="none" className="group hover:border-neutral-400 transition-colors">
            <div className="flex items-center gap-4 px-5 py-4">
              {/* Card count badge */}
              <div className="shrink-0 flex items-center justify-center w-12 h-12 border border-neutral-100 bg-neutral-50 font-mono text-sm font-medium text-neutral-600">
                {set.cards.length}
              </div>

              {/* Main info */}
              <Link href={`/flashcards/${set.id}`} className="flex-1 min-w-0">
                <p className="font-medium text-neutral-950 group-hover:underline truncate">{set.title}</p>
                {set.description && (
                  <p className="text-xs text-neutral-400 truncate mt-0.5">{set.description}</p>
                )}
                <p className="text-xs text-neutral-400 mt-0.5">{pluralCards(set.cards.length)}</p>
              </Link>

              {/* Actions */}
              <div className="flex items-center gap-1 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                <Link href={`/flashcards/${set.id}/study/flashcards`}>
                  <Button variant="outline" size="sm">Вчити</Button>
                </Link>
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
                  title="Експорт (Quizlet формат)"
                  className="p-2 text-neutral-400 hover:text-neutral-950 transition-colors"
                >
                  <Download size={14} />
                </button>
                <button
                  onClick={() => handleDelete(set)}
                  disabled={deletingId === set.id}
                  title="Видалити"
                  className="p-2 text-neutral-400 hover:text-red-600 transition-colors disabled:opacity-40"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
