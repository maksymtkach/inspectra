"use client";

import { useEffect, useState, useRef, type FormEvent } from "react";
import { useParams } from "next/navigation";
import { ApiClient } from "@/lib/api-client";
import {
  AssessmentHeader,
  AssessmentProgress,
  CompletionActions,
  PromptCard,
  ResultBanner,
  ResultList,
} from "@/components/flashcards-assessment/sections";
import { normalize, shuffle } from "@/components/flashcards-assessment/shared";
import { Button, Breadcrumbs } from "@/components/ui";
import type { Flashcard, FlashcardSet } from "@core/types";

interface WriteCard {
  card: Flashcard;
  result: "unanswered" | "correct" | "incorrect";
  userAnswer: string;
}

export default function WriteStudyPage() {
  const { id } = useParams<{ id: string }>();
  const [set, setSet] = useState<FlashcardSet | null>(null);
  const [cards, setCards] = useState<WriteCard[]>([]);
  const [index, setIndex] = useState(0);
  const [input, setInput] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    ApiClient.flashcardSets
      .getById(id)
      .then((s) => {
        setSet(s);
        setCards(shuffle(s.cards).map((card) => ({ card, result: "unanswered", userAnswer: "" })));
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Помилка"))
      .finally(() => setIsLoading(false));
  }, [id]);

  useEffect(() => {
    if (!submitted) inputRef.current?.focus();
  }, [index, submitted]);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!input.trim()) return;
    const correct = normalize(cards[index].card.faces[1]?.content ?? "") === normalize(input);
    const updated = [...cards];
    updated[index] = { ...updated[index], result: correct ? "correct" : "incorrect", userAnswer: input };
    setCards(updated);
    setSubmitted(true);
  }

  function handleNext() {
    if (index < cards.length - 1) {
      setIndex((i) => i + 1);
      setInput("");
      setSubmitted(false);
    } else {
      setDone(true);
    }
  }

  function restart() {
    if (!set) return;
    setCards(shuffle(set.cards).map((card) => ({ card, result: "unanswered", userAnswer: "" })));
    setIndex(0);
    setInput("");
    setSubmitted(false);
    setDone(false);
  }

  if (isLoading) return <div className="p-8 text-neutral-400 text-sm">Завантаження...</div>;
  if (error) return <div className="p-8 text-red-600 text-sm">{error}</div>;
  if (!set || cards.length === 0) return null;

  const correctCount = cards.filter((c) => c.result === "correct").length;

  if (done) {
    return (
      <div className="page-shell">
        <div className="max-w-2xl mx-auto">
      <div className="flex flex-col items-center gap-6 py-12 text-center">
          <p className="text-2xl font-medium tracking-[-0.02em]">Результати</p>
          <p className="text-neutral-500 text-sm">
            Правильно: {correctCount} / {cards.length}
          </p>
          <div className="w-full mt-4 text-left">
            <ResultList
              items={cards.map((writeCard) => ({
                id: writeCard.card.id,
                prompt: writeCard.card.faces[0]?.content ?? "",
                expected: writeCard.card.faces[1]?.content ?? "",
                actual: writeCard.result === "incorrect" ? writeCard.userAnswer : undefined,
                correct: writeCard.result === "correct",
              }))}
            />
          </div>
          <CompletionActions onRestart={restart} restartLabel="Спочатку" setId={id} />
        </div>
      </div>
      </div>
    );
  }

  const current = cards[index];
  const isCorrect = current.result === "correct";

  return (
    <div className="page-shell">
      <Breadcrumbs
        className="mb-5"
        items={[
          { label: "Картки", href: "/flashcards" },
          { label: set.title, href: `/flashcards/${id}` },
          { label: "Написати" },
        ]}
      />
      <div className="max-w-2xl mx-auto">
      <AssessmentHeader
        progressLabel={`${index + 1} / ${cards.length}`}
        subtitle=""
        title={set.title}
      />

      <AssessmentProgress value={((index + 1) / cards.length) * 100} />

      <form onSubmit={handleSubmit} className="flex flex-col gap-6">
        <PromptCard
          content={current.card.faces[0]?.content ?? ""}
          label={current.card.faces[0]?.label ?? "Питання"}
        />

        <div>
          <label className="block text-xs font-medium uppercase tracking-widest text-neutral-400 mb-2">
            Ваша відповідь
          </label>
          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={submitted}
            placeholder="Введіть відповідь..."
            className={`w-full rounded-xl border px-4 py-3 text-sm outline-none transition-all duration-150 ${
              submitted
                ? isCorrect
                  ? "border-green-400 bg-green-50 text-green-800"
                  : "border-red-400 bg-red-50 text-red-800"
                : "border-slate-300 focus:border-teal-400 focus:ring-2 focus:ring-teal-400/20"
            }`}
          />
        </div>

        {submitted && (
          <ResultBanner
            correct={isCorrect}
            text={
              isCorrect
                ? "Правильно!"
                : `Правильна відповідь: ${current.card.faces[1]?.content}`
            }
          />
        )}

        <div className="flex justify-end">
          {!submitted ? (
            <Button type="submit" variant="primary" disabled={!input.trim()}>
              Перевірити
            </Button>
          ) : (
            <Button type="button" variant="primary" onClick={handleNext}>
              {index < cards.length - 1 ? "Далі" : "Переглянути результати"}
            </Button>
          )}
        </div>
      </form>
      </div>
    </div>
  );
}
