"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useParams, useRouter } from "next/navigation";
import { ApiClient } from "@/lib/api-client";
import { isAuthenticated } from "@/lib/auth-token";
import {
  TestMetaSection,
  TestQuestionsReadonly,
  TestSettingsSection,
} from "@/components/tests-edit/sections";
import { Breadcrumbs, Button, SectionLabel } from "@/components/ui";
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
        <TestMetaSection
          description={description}
          onDescriptionChange={setDescription}
          onTitleChange={setTitle}
          title={title}
        />

        <TestSettingsSection
          allowMultiple={allowMultiple}
          onAllowMultipleChange={setAllowMultiple}
          onShuffleQuestionsChange={setShuffleQuestions}
          onStrictModeChange={setStrictMode}
          onTimeLimitChange={setTimeLimit}
          shuffleQuestions={shuffleQuestions}
          strictMode={strictMode}
          timeLimit={timeLimit}
        />

        {test && <TestQuestionsReadonly test={test} />}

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
