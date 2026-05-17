"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Check, X, RotateCcw } from "lucide-react";
import { ApiClient } from "@/lib/api-client";
import { Button, SectionLabel, Breadcrumbs } from "@/components/ui";
import type { Flashcard, FlashcardSet } from "@core/types";

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function getWrongOptions(cards: Flashcard[], correct: Flashcard): string[] {
  return shuffle(cards.filter((c) => c.id !== correct.id))
    .slice(0, 3)
    .map((c) => c.faces[1]?.content ?? "");
}

interface LearnCard { card: Flashcard; status: "unseen" | "correct" | "incorrect"; }

export default function LearnStudyPage() {
  const { id } = useParams<{ id: string }>();
  const [set, setSet] = useState<FlashcardSet | null>(null);
  const [queue, setQueue] = useState<LearnCard[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [options, setOptions] = useState<string[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [sessionDone, setSessionDone] = useState(false);

  function buildQueue(cards: Flashcard[]): LearnCard[] {
    return shuffle(cards).map((card) => ({ card, status: "unseen" }));
  }

  function buildOptions(current: Flashcard, allCards: Flashcard[]): string[] {
    const wrong = getWrongOptions(allCards, current);
    return shuffle([current.faces[1]?.content ?? "", ...wrong]);
  }

  useEffect(() => {
    ApiClient.flashcardSets.getById(id).then((s) => {
      setSet(s);
      const q = buildQueue(s.cards);
      setQueue(q);
      if (q.length > 0) setOptions(buildOptions(q[0].card, s.cards));
    }).finally(() => setIsLoading(false));
  }, [id]);

  function handleSelect(option: string) {
    if (selected !== null) return;
    setSelected(option);
  }

  function handleNext() {
    if (!set || selected === null) return;
    const current = queue[currentIndex];
    const isCorrect = selected === (current.card.faces[1]?.content ?? "");
    const updatedQueue = [...queue];
    updatedQueue[currentIndex] = { ...current, status: isCorrect ? "correct" : "incorrect" };
    if (!isCorrect) updatedQueue.push({ card: current.card, status: "unseen" });

    const nextIndex = currentIndex + 1;
    setQueue(updatedQueue);
    setSelected(null);

    const originalIds = new Set(set.cards.map((c) => c.id));
    const correctIds = new Set(updatedQueue.filter((c) => c.status === "correct").map((c) => c.card.id));
    if ([...originalIds].every((cid) => correctIds.has(cid)) || nextIndex >= updatedQueue.length) {
      setSessionDone(true);
      return;
    }
    setCurrentIndex(nextIndex);
    if (updatedQueue[nextIndex]) setOptions(buildOptions(updatedQueue[nextIndex].card, set.cards));
  }

  function restart() {
    if (!set) return;
    const q = buildQueue(set.cards);
    setQueue(q);
    setCurrentIndex(0);
    setSelected(null);
    setSessionDone(false);
    if (q.length > 0) setOptions(buildOptions(q[0].card, set.cards));
  }

  if (isLoading) return <div className="p-8 text-neutral-400 text-sm">Завантаження...</div>;
  if (!set || queue.length === 0) return null;

  const correctCount = new Set(queue.filter((c) => c.status === "correct").map((c) => c.card.id)).size;
  const totalCards = set.cards.length;

  if (sessionDone) {
    return (
      <div className="page-shell">
        <Breadcrumbs className="mb-5" items={[{ label: "Картки", href: "/flashcards" }, { label: set.title, href: `/flashcards/${id}` }, { label: "Навчання" }]} />
      <div className="max-w-2xl mx-auto">
        <div className="flex flex-col items-center gap-6 py-16 text-center">
          <p className="text-2xl font-medium tracking-[-0.02em]">Відмінно!</p>
          <p className="text-neutral-500 text-sm">Усі {totalCards} карток вивчено правильно</p>
          <div className="flex gap-3">
            <Button variant="outline" onClick={restart}><RotateCcw size={13} className="mr-1.5" />Знову</Button>
            <Link href={`/flashcards/${id}`}><Button variant="primary">До набору</Button></Link>
          </div>
        </div>
      </div>
      </div>
    );
  }

  const current = queue[currentIndex];
  const face0 = current?.card.faces[0];
  const face1 = current?.card.faces[1];
  const isCorrect = selected === face1?.content;

  return (
    <div className="page-shell">
      <Breadcrumbs className="mb-5" items={[{ label: "Картки", href: "/flashcards" }, { label: set.title, href: `/flashcards/${id}` }, { label: "Навчання" }]} />

      <div className="max-w-2xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <p className="text-sm font-medium text-neutral-950">{set.title}</p>
        <span className="text-sm text-neutral-400">{correctCount} / {totalCards} вивчено</span>
      </div>

      <div className="mb-6">
        <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
          <div className="h-full rounded-full bg-teal-500 transition-all duration-300" style={{ width: `${(correctCount / totalCards) * 100}%` }} />
        </div>
      </div>

      <div className="flex flex-col gap-6">
        <div className="flex min-h-[140px] flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <SectionLabel as="div" className="mb-3">{face0?.label ?? "Питання"}</SectionLabel>
          <p className="text-xl font-medium tracking-[-0.02em] leading-relaxed">{face0?.content}</p>
        </div>

        <div>
          <SectionLabel as="div" className="mb-2">{face1?.label ?? "Відповідь"}</SectionLabel>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {options.map((option) => {
              const isSelected = selected === option;
              const showResult = selected !== null;
              const isRight = option === face1?.content;
              let cls = "rounded-xl p-4 text-sm text-left border transition-all duration-150 ";
              if (!showResult) cls += "border-slate-200 hover:border-teal-400 hover:bg-teal-50/50 cursor-pointer";
              else if (isRight) cls += "border-green-400 bg-green-50 text-green-800 cursor-default";
              else if (isSelected) cls += "border-red-400 bg-red-50 text-red-800 cursor-default";
              else cls += "border-slate-100 text-slate-400 cursor-default";
              return (
                <button key={option} className={cls} onClick={() => handleSelect(option)} disabled={!!selected}>
                  <div className="flex items-center gap-2">
                    {showResult && isRight && <Check size={13} className="text-green-600 shrink-0" />}
                    {showResult && isSelected && !isRight && <X size={13} className="text-red-500 shrink-0" />}
                    {option}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {selected !== null && (
          <div className={`rounded-xl border p-4 text-sm ${isCorrect ? "border-green-200 bg-green-50 text-green-800" : "border-red-200 bg-red-50 text-red-800"}`}>
            {isCorrect ? "Правильно!" : `Правильна відповідь: ${face1?.content}`}
          </div>
        )}

        {selected !== null && (
          <div className="flex justify-end">
            <Button variant="primary" onClick={handleNext}>Далі</Button>
          </div>
        )}
      </div>
      </div>
    </div>
  );
}
