"use client";

import Link from "next/link";
import {
  BookOpen,
  ChevronRight,
  ClipboardList,
  FlipHorizontal,
  Grid2x2,
  PenLine,
  Pencil,
  Download,
  Copy,
} from "lucide-react";
import { Button, SectionLabel } from "@/components/ui";
import { exportSet, pluralCards } from "@/components/flashcards-list/shared";
import type { FlashcardSet } from "@core/types";

const STUDY_MODES = [
  {
    key: "flashcards",
    label: "Картки",
    description:
      "Перегортайте картки — бачите питання, перевертаєте і бачите відповідь",
    icon: FlipHorizontal,
  },
  {
    key: "learn",
    label: "Навчання",
    description: "Вибір відповіді з варіантів. Хибні картки повертаються у чергу",
    icon: BookOpen,
  },
  {
    key: "write",
    label: "Написати",
    description:
      "Вводьте відповідь вручну без підказок — найкращий спосіб запам'ятати",
    icon: PenLine,
  },
  {
    key: "match",
    label: "Відповідність",
    description: "З'єднайте всі пари якомога швидше — таймер ведеться",
    icon: Grid2x2,
  },
  {
    key: "test",
    label: "Тест",
    description: "Автоматично згенерований тест з вибором і вільними відповідями",
    icon: ClipboardList,
  },
] as const;

export function FlashcardSetHeader({
  isDuplicating,
  onDuplicate,
  set,
  setId,
}: {
  isDuplicating: boolean;
  onDuplicate: () => void;
  set: FlashcardSet;
  setId: string;
}) {
  return (
    <div className="mb-8 flex items-start justify-between gap-4">
      <div>
        <SectionLabel as="div" className="mb-1">
          {pluralCards(set.cards.length)}
        </SectionLabel>
        <h1 className="page-title">{set.title}</h1>
        {set.description && <p className="page-intro">{set.description}</p>}
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <button
          onClick={() => exportSet(set)}
          title="Експорт (Quizlet формат)"
          className="rounded-xl border border-slate-200 p-2 text-slate-400 transition-all hover:border-slate-400 hover:text-slate-900"
        >
          <Download size={14} />
        </button>
        <button
          onClick={onDuplicate}
          disabled={isDuplicating}
          title="Дублювати набір"
          className="rounded-xl border border-slate-200 p-2 text-slate-400 transition-all hover:border-slate-400 hover:text-slate-900 disabled:opacity-40"
        >
          <Copy size={14} />
        </button>
        <Link href={`/flashcards/${setId}/edit`}>
          <Button variant="outline" size="sm">
            <Pencil size={13} className="mr-1.5" />
            Редагувати
          </Button>
        </Link>
      </div>
    </div>
  );
}

export function FlashcardStudyModes({ setId }: { setId: string }) {
  return (
    <>
      <div className="mb-3">
        <SectionLabel as="div" className="mb-3">
          Режим вивчення
        </SectionLabel>
        <Link href={`/flashcards/${setId}/study/flashcards`}>
          <div className="flex items-center justify-between gap-4 rounded-xl border border-teal-600 bg-teal-600 p-5 text-white transition-all hover:bg-teal-700 hover:shadow-md">
            <div className="flex items-center gap-4">
              <FlipHorizontal size={20} className="shrink-0 text-neutral-400" />
              <div>
                <p className="font-medium">Картки</p>
                <p className="mt-0.5 text-sm text-neutral-400">
                  Перегортайте картки — бачите питання, перевертаєте і бачите відповідь
                </p>
              </div>
            </div>
            <ChevronRight size={16} className="shrink-0 text-neutral-500" />
          </div>
        </Link>
      </div>

      <div className="mb-10 grid grid-cols-1 gap-2 sm:grid-cols-2">
        {STUDY_MODES.slice(1).map((mode) => {
          const Icon = mode.icon;
          return (
            <Link key={mode.key} href={`/flashcards/${setId}/study/${mode.key}`}>
              <div className="flex h-full items-center gap-4 rounded-xl border border-slate-200 p-4 transition-all hover:border-slate-400 hover:shadow-sm">
                <Icon size={18} className="shrink-0 text-neutral-400" />
                <div className="min-w-0">
                  <p className="text-sm font-medium text-neutral-950">
                    {mode.label}
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-neutral-400">
                    {mode.description}
                  </p>
                </div>
                <ChevronRight size={14} className="ml-auto shrink-0 text-neutral-300" />
              </div>
            </Link>
          );
        })}
      </div>
    </>
  );
}

export function FlashcardPreviewList({ set }: { set: FlashcardSet }) {
  return (
    <div>
      <SectionLabel as="div" className="mb-3">
        Всі картки
      </SectionLabel>
      <div className="flex flex-col gap-1">
        {set.cards.map((card, index) => (
          <div
            key={card.id}
            className="flex overflow-hidden rounded-xl border border-slate-100 transition-colors hover:border-slate-200"
          >
            <div className="flex w-8 shrink-0 items-center justify-center border-r border-slate-100 font-mono text-[10px] text-slate-300">
              {index + 1}
            </div>
            {card.faces.map((face, faceIndex) => (
              <div
                key={`${card.id}-${faceIndex}`}
                className={`min-w-0 flex-1 px-4 py-3 ${
                  faceIndex > 0 ? "border-l border-neutral-100" : ""
                }`}
              >
                <p className="mb-0.5 text-[9px] font-medium uppercase tracking-widest text-neutral-300">
                  {face.label}
                </p>
                <p
                  className={`text-sm ${
                    faceIndex === 0 ? "text-neutral-950" : "text-neutral-500"
                  }`}
                >
                  {face.content}
                </p>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
