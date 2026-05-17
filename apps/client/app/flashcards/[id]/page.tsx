"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  BookOpen,
  Copy,
  Download,
  FlipHorizontal,
  Grid2x2,
  PenLine,
  ClipboardList,
  Pencil,
  ChevronRight,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { ApiClient } from "@/lib/api-client";
import { Button, Card, SectionLabel, Breadcrumbs } from "@/components/ui";
import type { FlashcardFace, FlashcardSet } from "@core/types";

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

const STUDY_MODES = [
  {
    key: "flashcards",
    label: "Картки",
    description: "Перегортайте картки — бачите питання, перевертаєте і бачите відповідь",
    icon: FlipHorizontal,
    accent: "border-neutral-200 hover:border-teal-500",
  },
  {
    key: "learn",
    label: "Навчання",
    description: "Вибір відповіді з варіантів. Хибні картки повертаються у чергу",
    icon: BookOpen,
    accent: "border-neutral-200 hover:border-teal-500",
  },
  {
    key: "write",
    label: "Написати",
    description: "Вводьте відповідь вручну без підказок — найкращий спосіб запам'ятати",
    icon: PenLine,
    accent: "border-neutral-200 hover:border-teal-500",
  },
  {
    key: "match",
    label: "Відповідність",
    description: "З'єднайте всі пари якомога швидше — таймер ведеться",
    icon: Grid2x2,
    accent: "border-neutral-200 hover:border-teal-500",
  },
  {
    key: "test",
    label: "Тест",
    description: "Автоматично згенерований тест з вибором і вільними відповідями",
    icon: ClipboardList,
    accent: "border-neutral-200 hover:border-teal-500",
  },
] as const;

function pluralCards(n: number) {
  if (n === 1) return "1 картка";
  if (n >= 2 && n <= 4) return `${n} картки`;
  return `${n} карток`;
}

export default function FlashcardSetPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [set, setSet] = useState<FlashcardSet | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [isDuplicating, setIsDuplicating] = useState(false);

  useEffect(() => {
    ApiClient.flashcardSets
      .getById(id)
      .then(setSet)
      .catch((err) => setError(err instanceof Error ? err.message : "Помилка завантаження"))
      .finally(() => setIsLoading(false));
  }, [id]);

  async function handleDuplicate() {
    setIsDuplicating(true);
    try {
      const copy = await ApiClient.flashcardSets.duplicate(id);
      router.push(`/flashcards/${copy.id}`);
    } catch {
      setIsDuplicating(false);
    }
  }

  if (isLoading) return <div className="p-8 text-neutral-400 text-sm">Завантаження...</div>;
  if (error) return <div className="p-8 text-red-600 text-sm">{error}</div>;
  if (!set) return null;

  return (
    <div className="page-shell">
      {/* Breadcrumbs */}
      <Breadcrumbs
        className="mb-5"
        items={[
          { label: "Картки", href: "/flashcards" },
          { label: set.title },
        ]}
      />

      {/* Header */}
      <div className="flex items-start justify-between gap-4 mb-8">
        <div>
          <SectionLabel as="div" className="mb-1">{pluralCards(set.cards.length)}</SectionLabel>
          <h1 className="page-title">{set.title}</h1>
          {set.description && <p className="page-intro">{set.description}</p>}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => exportSet(set)}
            title="Експорт (Quizlet формат)"
            className="rounded-xl border border-slate-200 p-2 text-slate-400 transition-all hover:border-slate-400 hover:text-slate-900"
          >
            <Download size={14} />
          </button>
          <button
            onClick={handleDuplicate}
            disabled={isDuplicating}
            title="Дублювати набір"
            className="rounded-xl border border-slate-200 p-2 text-slate-400 transition-all hover:border-slate-400 hover:text-slate-900 disabled:opacity-40"
          >
            <Copy size={14} />
          </button>
          <Link href={`/flashcards/${id}/edit`}>
            <Button variant="outline" size="sm">
              <Pencil size={13} className="mr-1.5" />
              Редагувати
            </Button>
          </Link>
        </div>
      </div>

      {/* Quick start — first mode prominent */}
      <div className="mb-3">
        <SectionLabel as="div" className="mb-3">Режим вивчення</SectionLabel>
        <Link href={`/flashcards/${id}/study/flashcards`}>
          <div className="flex items-center justify-between gap-4 rounded-xl border border-teal-600 bg-teal-600 p-5 text-white transition-all hover:bg-teal-700 hover:shadow-md">
            <div className="flex items-center gap-4">
              <FlipHorizontal size={20} className="text-neutral-400 shrink-0" />
              <div>
                <p className="font-medium">Картки</p>
                <p className="text-sm text-neutral-400 mt-0.5">Перегортайте картки — бачите питання, перевертаєте і бачите відповідь</p>
              </div>
            </div>
            <ChevronRight size={16} className="text-neutral-500 shrink-0" />
          </div>
        </Link>
      </div>

      {/* Other modes */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-10">
        {STUDY_MODES.slice(1).map((mode) => {
          const Icon = mode.icon;
          return (
            <Link key={mode.key} href={`/flashcards/${id}/study/${mode.key}`}>
              <div className="flex h-full items-center gap-4 rounded-xl border border-slate-200 p-4 transition-all hover:border-slate-400 hover:shadow-sm">
                <Icon size={18} className="text-neutral-400 shrink-0" />
                <div className="min-w-0">
                  <p className="text-sm font-medium text-neutral-950">{mode.label}</p>
                  <p className="text-xs text-neutral-400 mt-0.5 leading-relaxed">{mode.description}</p>
                </div>
                <ChevronRight size={14} className="text-neutral-300 shrink-0 ml-auto" />
              </div>
            </Link>
          );
        })}
      </div>

      {/* Cards preview */}
      <div>
        <SectionLabel as="div" className="mb-3">Всі картки</SectionLabel>
        <div className="flex flex-col gap-1">
          {set.cards.map((card, i) => (
            <div key={card.id} className="flex overflow-hidden rounded-xl border border-slate-100 transition-colors hover:border-slate-200">
              <div className="flex w-8 shrink-0 items-center justify-center border-r border-slate-100 font-mono text-[10px] text-slate-300">
                {i + 1}
              </div>
              {card.faces.map((face, fi) => (
                <div key={fi} className={`flex-1 min-w-0 px-4 py-3 ${fi > 0 ? "border-l border-neutral-100" : ""}`}>
                  <p className="text-[9px] font-medium uppercase tracking-widest text-neutral-300 mb-0.5">{face.label}</p>
                  <p className={`text-sm ${fi === 0 ? "text-neutral-950" : "text-neutral-500"}`}>{face.content}</p>
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
