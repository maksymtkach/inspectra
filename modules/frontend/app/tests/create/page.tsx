"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ApiClient } from "@/lib/api-client";
import { Button, Card, SectionLabel, Input, Textarea, Select } from "@/components/ui";
import type { QuestionType } from "@core/types";

interface QuestionDraft {
  text: string;
  type: QuestionType;
  options: string[];
  required: boolean;
  description: string;
  scaleMin: number;
  scaleMax: number;
}

const EMPTY_QUESTION: QuestionDraft = {
  text: "",
  type: "open-ended",
  options: [],
  required: true,
  description: "",
  scaleMin: 1,
  scaleMax: 5,
};

const TYPE_LABELS: Record<QuestionType, string> = {
  "open-ended": "Розгорнута відповідь (довгий текст + AI-детекція)",
  "short-text": "Короткий текст (один рядок)",
  "single-choice": "Один варіант (радіокнопка)",
  "multiple-choice": "Декілька варіантів (чекбокси)",
  "scale": "Шкала (оцінка)",
};

export default function CreateTestPage() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [questions, setQuestions] = useState<QuestionDraft[]>([{ ...EMPTY_QUESTION }]);
  const [shuffleQuestions, setShuffleQuestions] = useState(false);
  const [timeLimitEnabled, setTimeLimitEnabled] = useState(false);
  const [timeLimit, setTimeLimit] = useState(10);
  const [allowMultipleSubmissions, setAllowMultipleSubmissions] = useState(false);
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  function addQuestion() {
    setQuestions((prev) => [...prev, { ...EMPTY_QUESTION }]);
  }

  function removeQuestion(index: number) {
    setQuestions((prev) => prev.filter((_, i) => i !== index));
  }

  function moveQuestion(index: number, direction: "up" | "down") {
    setQuestions((prev) => {
      const next = [...prev];
      const target = direction === "up" ? index - 1 : index + 1;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }

  function updateQuestion(index: number, patch: Partial<QuestionDraft>) {
    setQuestions((prev) =>
      prev.map((q, i) => (i === index ? { ...q, ...patch } : q))
    );
  }

  function addOption(questionIndex: number) {
    updateQuestion(questionIndex, {
      options: [...questions[questionIndex].options, ""],
    });
  }

  function updateOption(questionIndex: number, optionIndex: number, value: string) {
    const updated = [...questions[questionIndex].options];
    updated[optionIndex] = value;
    updateQuestion(questionIndex, { options: updated });
  }

  function removeOption(questionIndex: number, optionIndex: number) {
    updateQuestion(questionIndex, {
      options: questions[questionIndex].options.filter((_, i) => i !== optionIndex),
    });
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setIsSubmitting(true);

    try {
      const test = await ApiClient.tests.create({
        title,
        description,
        shuffleQuestions,
        timeLimit: timeLimitEnabled ? timeLimit : null,
        allowMultipleSubmissions,
        questions: questions.map((q, index) => ({
          text: q.text,
          type: q.type,
          options: q.type === "scale"
            ? [String(q.scaleMin), String(q.scaleMax)]
            : q.options.filter(Boolean),
          order: index,
          required: q.required,
          description: q.description,
        })),
      });
      router.push(`/tests/${test.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Помилка створення тесту");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="page-shell">
      <div className="page-heading">
        <SectionLabel as="div" className="mb-1">Новий тест</SectionLabel>
        <h1 className="page-title">Створення тесту</h1>
        <p className="page-intro">
          Зберіть структуру тесту, налаштування проходження і типи відповідей в одному послідовному сценарії.
        </p>
      </div>

      {error && (
        <div className="mb-4 p-3 border border-red-200 bg-red-50 text-red-700 text-sm">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="flex flex-col gap-6">
        {/* Метадані тесту */}
        <Card padding="lg" className="flex flex-col gap-4">
          <div>
            <SectionLabel as="div" className="mb-2">Назва</SectionLabel>
            <Input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </div>
          <div>
            <SectionLabel as="div" className="mb-2">Опис</SectionLabel>
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              placeholder="Необов'язкові інструкції для респондентів"
            />
          </div>
        </Card>

        {/* Налаштування */}
        <Card padding="lg" className="flex flex-col gap-4">
          <SectionLabel as="div">Налаштування</SectionLabel>

          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={shuffleQuestions}
              onChange={(e) => setShuffleQuestions(e.target.checked)}
              className="w-4 h-4 accent-neutral-950"
            />
            <span className="text-sm text-neutral-700">Перемішувати питання для кожного респондента</span>
          </label>

          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={allowMultipleSubmissions}
              onChange={(e) => setAllowMultipleSubmissions(e.target.checked)}
              className="w-4 h-4 accent-neutral-950"
            />
            <span className="text-sm text-neutral-700">Дозволити кілька відповідей від одного респондента</span>
          </label>

          <div className="flex items-center gap-3">
            <label className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={timeLimitEnabled}
                onChange={(e) => setTimeLimitEnabled(e.target.checked)}
                className="w-4 h-4 accent-neutral-950"
              />
              <span className="text-sm text-neutral-700">Обмеження часу:</span>
            </label>
            {timeLimitEnabled && (
              <div className="flex items-center gap-2">
                <Input
                  type="number"
                  value={timeLimit}
                  onChange={(e) => setTimeLimit(Math.max(1, Number(e.target.value)))}
                  className="w-20 text-center"
                  min={1}
                  max={180}
                />
                <span className="text-sm text-neutral-500">хвилин</span>
              </div>
            )}
          </div>
        </Card>

        {/* Питання */}
        <div className="flex flex-col gap-4">
          <SectionLabel as="div">Питання</SectionLabel>

          {questions.map((question, questionIndex) => (
            <Card key={questionIndex} padding="lg" className="flex flex-col gap-4">
              <div className="flex items-center justify-between gap-2">
                <SectionLabel as="div">Питання {questionIndex + 1}</SectionLabel>
                <div className="flex items-center gap-1 ml-auto">
                  <button
                    type="button"
                    onClick={() => moveQuestion(questionIndex, "up")}
                    disabled={questionIndex === 0}
                    className="p-1 text-neutral-400 hover:text-neutral-950 disabled:opacity-20 disabled:cursor-not-allowed"
                    title="Вгору"
                  >
                    Вгору
                  </button>
                  <button
                    type="button"
                    onClick={() => moveQuestion(questionIndex, "down")}
                    disabled={questionIndex === questions.length - 1}
                    className="p-1 text-neutral-400 hover:text-neutral-950 disabled:opacity-20 disabled:cursor-not-allowed"
                    title="Вниз"
                  >
                    Вниз
                  </button>
                  {questions.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeQuestion(questionIndex)}
                      className="p-1 text-neutral-400 hover:text-red-500 text-sm ml-1"
                    >
                      Видалити
                    </button>
                  )}
                </div>
              </div>

              <Input
                type="text"
                value={question.text}
                onChange={(e) => updateQuestion(questionIndex, { text: e.target.value })}
                placeholder="Текст питання"
                required
              />

              <Input
                type="text"
                value={question.description}
                onChange={(e) => updateQuestion(questionIndex, { description: e.target.value })}
                placeholder="Підказка (необов'язково)"
              />

              <div className="flex items-center gap-3 flex-wrap">
                <Select
                  value={question.type}
                  onChange={(e) =>
                    updateQuestion(questionIndex, { type: e.target.value as QuestionType, options: [] })
                  }
                  className="flex-1"
                >
                  {(Object.entries(TYPE_LABELS) as [QuestionType, string][]).map(([value, label]) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
                </Select>

                <label className="flex items-center gap-2 text-sm cursor-pointer">
                  <input
                    type="checkbox"
                    checked={question.required}
                    onChange={(e) => updateQuestion(questionIndex, { required: e.target.checked })}
                    className="w-3.5 h-3.5 accent-neutral-950"
                  />
                  <span className="text-neutral-600">Обов'язкове</span>
                </label>
              </div>

              {question.type === "scale" && (
                <div className="flex items-center gap-3 text-sm">
                  <span className="text-neutral-500">Діапазон:</span>
                  <Input
                    type="number"
                    value={question.scaleMin}
                    onChange={(e) => updateQuestion(questionIndex, { scaleMin: Number(e.target.value) })}
                    className="w-16 text-center"
                    min={0}
                    max={question.scaleMax - 1}
                  />
                  <span className="text-neutral-400">до</span>
                  <Input
                    type="number"
                    value={question.scaleMax}
                    onChange={(e) => updateQuestion(questionIndex, { scaleMax: Number(e.target.value) })}
                    className="w-16 text-center"
                    min={question.scaleMin + 1}
                    max={10}
                  />
                  <span className="text-neutral-400 text-xs">
                    ({Array.from({ length: question.scaleMax - question.scaleMin + 1 }, (_, i) => question.scaleMin + i).join(" · ")})
                  </span>
                </div>
              )}

              {(question.type === "single-choice" || question.type === "multiple-choice") && (
                <div className="flex flex-col gap-2">
                  {question.options.map((option, optionIndex) => (
                    <div key={optionIndex} className="flex items-center gap-2">
                      <div className="h-4 w-4 shrink-0 border border-neutral-300" />
                      <Input
                        type="text"
                        value={option}
                        onChange={(e) => updateOption(questionIndex, optionIndex, e.target.value)}
                        placeholder={`Варіант ${optionIndex + 1}`}
                        className="flex-1"
                      />
                      <button
                        type="button"
                        onClick={() => removeOption(questionIndex, optionIndex)}
                        className="text-neutral-400 hover:text-red-500 text-sm"
                      >
                        Прибрати
                      </button>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() => addOption(questionIndex)}
                    className="text-sm text-neutral-500 hover:text-neutral-950 self-start"
                  >
                    Додати варіант
                  </button>
                </div>
              )}
            </Card>
          ))}

          <button
            type="button"
            onClick={addQuestion}
            className="py-2 border border-dashed border-neutral-300 text-neutral-500 hover:text-neutral-950 hover:border-neutral-950 text-sm transition-colors"
          >
            Додати питання
          </button>
        </div>

        <Button type="submit" variant="primary" disabled={isSubmitting} className="w-full justify-center">
          {isSubmitting ? "Створення..." : "Створити тест"}
        </Button>
      </form>
    </div>
  );
}
