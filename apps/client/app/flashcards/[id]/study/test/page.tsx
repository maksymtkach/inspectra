"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Check, X, RotateCcw } from "lucide-react";
import { ApiClient } from "@/lib/api-client";
import { Button, Card, SectionLabel, Breadcrumbs } from "@/components/ui";
import type { Flashcard, FlashcardSet } from "@core/types";

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function getOptions(cards: Flashcard[], correct: Flashcard): string[] {
  const wrong = shuffle(cards.filter((c) => c.id !== correct.id)).slice(0, 3).map((c) => c.faces[1]?.content ?? "");
  return shuffle([correct.faces[1]?.content ?? "", ...wrong]);
}

type QuestionType = "multiple-choice" | "written";

interface Question {
  card: Flashcard;
  type: QuestionType;
  options?: string[]; // only for multiple-choice
}

interface Answer {
  cardId: string;
  userAnswer: string;
  correct: boolean;
}

function buildQuestions(cards: Flashcard[]): Question[] {
  return shuffle(cards).map((card, i) => ({
    card,
    type: i % 3 === 2 ? "written" : "multiple-choice",
    options: i % 3 === 2 ? undefined : getOptions(cards, card),
  }));
}

function normalize(s: string) {
  return s.trim().toLowerCase().replace(/\s+/g, " ");
}

export default function TestStudyPage() {
  const { id } = useParams<{ id: string }>();
  const [set, setSet] = useState<FlashcardSet | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [results, setResults] = useState<Answer[] | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    ApiClient.flashcardSets
      .getById(id)
      .then((s) => {
        setSet(s);
        setQuestions(buildQuestions(s.cards));
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Помилка"))
      .finally(() => setIsLoading(false));
  }, [id]);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!set) return;
    const res: Answer[] = questions.map((q) => {
      const userAnswer = answers[q.card.id] ?? "";
      const correctAnswer = q.card.faces[1]?.content ?? "";
      const correct =
        q.type === "multiple-choice"
          ? userAnswer === correctAnswer
          : normalize(userAnswer) === normalize(correctAnswer);
      return { cardId: q.card.id, userAnswer, correct };
    });
    setResults(res);
  }

  function restart() {
    if (!set) return;
    setQuestions(buildQuestions(set.cards));
    setAnswers({});
    setResults(null);
  }

  if (isLoading) return <div className="p-8 text-neutral-400 text-sm">Завантаження...</div>;
  if (error) return <div className="p-8 text-red-600 text-sm">{error}</div>;
  if (!set) return null;

  if (results) {
    const score = results.filter((r) => r.correct).length;
    const total = results.length;
    const pct = Math.round((score / total) * 100);

    return (
      <div className="page-shell">
        <div className="max-w-2xl mx-auto">
      <div className="flex items-center justify-between mb-8">
          <p className="text-sm font-medium text-neutral-950">{set.title}</p>
        </div>

        <div className="text-center mb-8">
          <p className="text-4xl font-bold tracking-[-0.03em] mb-1">{pct}%</p>
          <p className="text-neutral-500 text-sm">{score} з {total} правильно</p>
        </div>

        <div className="flex flex-col gap-3 mb-8">
          {questions.map((q, i) => {
            const result = results[i];
            return (
              <Card key={q.card.id} padding="none">
                <div className={`flex items-start gap-3 p-4 border-l-4 ${result.correct ? "border-l-green-500" : "border-l-red-500"}`}>
                  {result.correct ? (
                    <Check size={16} className="text-green-600 mt-0.5 shrink-0" />
                  ) : (
                    <X size={16} className="text-red-500 mt-0.5 shrink-0" />
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-neutral-950">{q.card.faces[0]?.content}</p>
                    <p className="text-sm text-neutral-500 mt-0.5">Правильно: {q.card.faces[1]?.content}</p>
                    {!result.correct && result.userAnswer && (
                      <p className="text-sm text-red-600 mt-0.5">Ваша відповідь: {result.userAnswer}</p>
                    )}
                    {!result.correct && !result.userAnswer && (
                      <p className="text-sm text-red-400 mt-0.5 italic">Без відповіді</p>
                    )}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>

        <div className="flex justify-center gap-3">
          <Button variant="outline" onClick={restart}>
            <RotateCcw size={14} className="mr-1.5" />
            Новий тест
          </Button>
          <Link href={`/flashcards/${id}`}>
            <Button variant="primary">До набору</Button>
          </Link>
        </div>
      </div>
      </div>
    );
  }

  const answered = Object.keys(answers).length;

  return (
    <div className="page-shell">
      <Breadcrumbs
        className="mb-5"
        items={[
          { label: "Картки", href: "/flashcards" },
          { label: set.title, href: `/flashcards/${id}` },
          { label: "Тест" },
        ]}
      />
      <div className="max-w-2xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <p className="text-sm font-medium text-neutral-950">{set.title}</p>
        <span className="text-sm text-neutral-400">{answered} / {questions.length} відповідей</span>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-6">
        {questions.map((q, i) => (
          <Card key={q.card.id}>
            <div className="flex flex-col gap-4">
              <div>
                <SectionLabel as="div" className="mb-2">Питання {i + 1}</SectionLabel>
                <p className="text-base font-medium text-neutral-950">{q.card.faces[0]?.content}</p>
              </div>

              {q.type === "multiple-choice" && q.options && (
                <div className="flex flex-col gap-2">
                  {q.options.map((option) => (
                    <label
                      key={option}
                      className="flex cursor-pointer items-center gap-3 rounded-xl border border-slate-200 p-3 text-sm transition-all hover:border-teal-400 hover:bg-teal-50/50"
                    >
                      <input
                        type="radio"
                        name={`q-${q.card.id}`}
                        value={option}
                        checked={answers[q.card.id] === option}
                        onChange={() => setAnswers((prev) => ({ ...prev, [q.card.id]: option }))}
                        className="accent-teal-600"
                      />
                      {option}
                    </label>
                  ))}
                </div>
              )}

              {q.type === "written" && (
                <div>
                  <input
                    type="text"
                    placeholder="Введіть відповідь..."
                    value={answers[q.card.id] ?? ""}
                    onChange={(e) => setAnswers((prev) => ({ ...prev, [q.card.id]: e.target.value }))}
                    className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none transition-all focus:border-teal-400 focus:ring-2 focus:ring-teal-400/20"
                  />
                  <p className="mt-1 text-xs text-neutral-400">Вільна відповідь — регістр не враховується</p>
                </div>
              )}
            </div>
          </Card>
        ))}

        <div className="flex justify-end">
          <Button type="submit" variant="primary">
            Завершити тест
          </Button>
        </div>
      </form>
      </div>
    </div>
  );
}
