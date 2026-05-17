"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useParams, useRouter } from "next/navigation";
import { ApiClient } from "@/lib/api-client";
import { isAuthenticated } from "@/lib/auth-token";
import { Button, Card, Input, SectionLabel, Breadcrumbs } from "@/components/ui";
import { QUESTION_TYPE_LABELS } from "@/lib/constants";
import type { Test } from "@core/types";

export default function EditTestPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();

  const [test, setTest] = useState<Test | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [shuffleQuestions, setShuffleQuestions] = useState(false);
  const [timeLimit, setTimeLimit] = useState("");
  const [allowMultiple, setAllowMultiple] = useState(false);
  const [strictMode, setStrictMode] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isAuthenticated()) { router.push("/auth/login"); return; }
    ApiClient.tests.getById(id)
      .then((t) => {
        setTest(t);
        setTitle(t.title);
        setDescription(t.description);
        setShuffleQuestions(t.shuffleQuestions);
        setTimeLimit(t.timeLimit ? String(t.timeLimit) : "");
        setAllowMultiple(t.allowMultipleSubmissions);
        setStrictMode(t.strictModeEnabled);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Помилка завантаження"))
      .finally(() => setIsLoading(false));
  }, [id, router]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) { setError("Введіть назву тесту"); return; }
    setIsSubmitting(true);
    setError("");
    try {
      await ApiClient.tests.update(id, {
        title: title.trim(),
        description: description.trim(),
        shuffleQuestions,
        timeLimit: timeLimit ? Number(timeLimit) : null,
        allowMultipleSubmissions: allowMultiple,
        strictModeEnabled: strictMode,
      });
      router.push("/tests");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Помилка збереження");
      setIsSubmitting(false);
    }
  }

  if (isLoading) return <div className="p-8 text-neutral-400 text-sm">Завантаження...</div>;

  return (
    <div className="page-shell max-w-2xl">
      <Breadcrumbs className="mb-5" items={[
        { label: "Тести", href: "/tests" },
        { label: test?.title ?? "Тест", href: `/tests/${id}` },
        { label: "Редагування" },
      ]} />

      <div className="page-heading">
        <SectionLabel as="div" className="mb-1">Редагування</SectionLabel>
        <h1 className="page-title">Редагувати тест</h1>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-6">
        <Card>
          <div className="flex flex-col gap-4">
            <div>
              <label className="block text-[10px] font-medium uppercase tracking-widest text-neutral-400 mb-2">
                Назва *
              </label>
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Назва тесту"
                className="text-base"
              />
            </div>
            <div>
              <label className="block text-[10px] font-medium uppercase tracking-widest text-neutral-400 mb-2">
                Опис
              </label>
              <Input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Короткий опис тесту..."
              />
            </div>
          </div>
        </Card>

        <Card>
          <p className="text-[10px] font-medium uppercase tracking-widest text-neutral-400 mb-4">Налаштування</p>
          <div className="flex flex-col gap-4">
            <label className="flex items-center justify-between gap-4 cursor-pointer">
              <div>
                <p className="text-sm font-medium text-neutral-950">Перемішати питання</p>
                <p className="text-xs text-neutral-400 mt-0.5">Питання подаються у випадковому порядку</p>
              </div>
              <input
                type="checkbox"
                checked={shuffleQuestions}
                onChange={(e) => setShuffleQuestions(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 accent-teal-600 shrink-0"
              />
            </label>

            <div className="h-px bg-neutral-100" />

            <label className="flex items-center justify-between gap-4 cursor-pointer">
              <div>
                <p className="text-sm font-medium text-neutral-950">Кілька спроб</p>
                <p className="text-xs text-neutral-400 mt-0.5">Дозволити здавати тест більше одного разу</p>
              </div>
              <input
                type="checkbox"
                checked={allowMultiple}
                onChange={(e) => setAllowMultiple(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 accent-teal-600 shrink-0"
              />
            </label>

            <div className="h-px bg-neutral-100" />

            <label className="flex items-center justify-between gap-4 cursor-pointer">
              <div>
                <p className="text-sm font-medium text-neutral-950">Строгий режим</p>
                <p className="text-xs text-neutral-400 mt-0.5">Тест завершується при виході з вкладки</p>
              </div>
              <input
                type="checkbox"
                checked={strictMode}
                onChange={(e) => setStrictMode(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 accent-teal-600 shrink-0"
              />
            </label>

            <div className="h-px bg-neutral-100" />

            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-neutral-950">Ліміт часу (хвилини)</p>
                <p className="text-xs text-neutral-400 mt-0.5">Залиште порожнім, щоб прибрати обмеження</p>
              </div>
              <input
                type="number"
                min="1"
                max="300"
                value={timeLimit}
                onChange={(e) => setTimeLimit(e.target.value)}
                placeholder="—"
                className="w-20 rounded-xl border border-slate-200 px-3 py-2 text-sm text-center outline-none transition-all focus:border-teal-400 focus:ring-2 focus:ring-teal-400/20"
              />
            </div>
          </div>
        </Card>

        {test && test.questions.length > 0 && (
          <div>
            <div className="flex items-center gap-2 mb-3">
              <p className="text-[10px] font-medium uppercase tracking-widest text-neutral-400">Питання</p>
              <span className="text-[10px] text-neutral-300">· не редагуються після створення</span>
            </div>
            <div className="flex flex-col gap-2">
              {test.questions.map((q, i) => (
                <div key={q.id} className="flex items-start gap-3 rounded-xl border border-slate-100 bg-slate-50 px-4 py-3">
                  <span className="shrink-0 font-mono text-xs text-neutral-400 mt-0.5">{i + 1}</span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-neutral-700 truncate">{q.text}</p>
                    <p className="text-[10px] text-neutral-400 mt-0.5">
                      {QUESTION_TYPE_LABELS[q.type]} · {q.points} {q.points === 1 ? "бал" : "балів"}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>
        )}

        <div className="flex items-center justify-end gap-3 border-t border-neutral-100 pt-5">
          <Button type="button" variant="outline" onClick={() => router.back()}>
            Скасувати
          </Button>
          <Button type="submit" variant="primary" disabled={isSubmitting}>
            {isSubmitting ? "Збереження..." : "Зберегти зміни"}
          </Button>
        </div>
      </form>
    </div>
  );
}
