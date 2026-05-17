"use client";

import { useEffect, useState, useRef, type FormEvent } from "react";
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

function normalize(s: string) {
  return s.trim().toLowerCase().replace(/\s+/g, " ");
}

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
          <div className="w-full flex flex-col gap-2 mt-4 text-left">
            {cards.map((wc) => (
              <div key={wc.card.id} className={`rounded-xl p-4 border text-sm ${wc.result === "correct" ? "border-green-200 bg-green-50" : "border-red-200 bg-red-50"}`}>
                <div className="flex items-start gap-2">
                  {wc.result === "correct" ? <Check size={14} className="text-green-600 mt-0.5 shrink-0" /> : <X size={14} className="text-red-500 mt-0.5 shrink-0" />}
                  <div>
                    <p className="font-medium text-neutral-950">{wc.card.faces[0]?.content}</p>
                    <p className="text-neutral-500 mt-0.5">Правильно: {wc.card.faces[1]?.content}</p>
                    {wc.result === "incorrect" && (
                      <p className="text-red-700 mt-0.5">Ваша відповідь: {wc.userAnswer}</p>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
          <div className="flex gap-3 mt-4">
            <Button variant="outline" onClick={restart}>
              <RotateCcw size={14} className="mr-1.5" />
              Спочатку
            </Button>
            <Link href={`/flashcards/${id}`}>
              <Button variant="primary">До набору</Button>
            </Link>
          </div>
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
      <div className="flex items-center justify-between mb-6">
        <p className="text-sm font-medium text-neutral-950">{set.title}</p>
        <span className="text-sm text-neutral-400">{index + 1} / {cards.length}</span>
      </div>

      <div className="mb-6">
        <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full rounded-full bg-teal-500 transition-all duration-300"
            style={{ width: `${((index + 1) / cards.length) * 100}%` }}
          />
        </div>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-6">
        <div className="flex min-h-[140px] flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <SectionLabel as="div" className="mb-3">{current.card.faces[0]?.label ?? "Питання"}</SectionLabel>
          <p className="text-xl font-medium tracking-[-0.02em] leading-relaxed">{current.card.faces[0]?.content}</p>
        </div>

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
          <div className={`rounded-xl border p-4 text-sm ${isCorrect ? "border-green-200 bg-green-50 text-green-800" : "border-red-200 bg-red-50 text-red-800"}`}>
            {isCorrect ? "Правильно!" : `Правильна відповідь: ${current.card.faces[1]?.content}`}
          </div>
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
