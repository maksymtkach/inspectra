"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { ApiClient } from "@/lib/api-client";
import {
  AnswerOptions,
  AssessmentHeader,
  AssessmentProgress,
  CompletionActions,
  PromptCard,
  ResultBanner,
} from "@/components/flashcards-assessment/sections";
import { shuffle } from "@/components/flashcards-assessment/shared";
import { Button, SectionLabel, Breadcrumbs } from "@/components/ui";
import type { Flashcard, FlashcardSet } from "@core/types";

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
          <CompletionActions onRestart={restart} restartLabel="Знову" setId={id} />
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
      <AssessmentHeader
        progressLabel={`${correctCount} / ${totalCards} вивчено`}
        subtitle=""
        title={set.title}
      />

      <AssessmentProgress value={(correctCount / totalCards) * 100} />

      <div className="flex flex-col gap-6">
        <PromptCard
          content={face0?.content ?? ""}
          label={face0?.label ?? "Питання"}
        />

        <div>
          <SectionLabel as="div" className="mb-2">{face1?.label ?? "Відповідь"}</SectionLabel>
          <AnswerOptions
            correctValue={face1?.content}
            onSelect={handleSelect}
            options={options}
            selected={selected}
            showResults={selected !== null}
          />
        </div>

        {selected !== null && (
          <ResultBanner
            correct={isCorrect}
            text={isCorrect ? "Правильно!" : `Правильна відповідь: ${face1?.content}`}
          />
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
