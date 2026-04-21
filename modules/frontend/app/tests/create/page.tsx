"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ApiClient } from "@/lib/api-client";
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
  "open-ended": "Open-ended (long text + AI detection)",
  "short-text": "Short text (single line)",
  "single-choice": "Single choice (radio)",
  "multiple-choice": "Multiple choice (checkboxes)",
  "scale": "Scale (rating)",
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
      setError(err instanceof Error ? err.message : "Failed to create test");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="max-w-2xl mx-auto p-8">
      <h1 className="text-2xl font-bold mb-6">Create Test</h1>

      {error && (
        <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded text-red-700 text-sm">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="flex flex-col gap-6">
        {/* Test metadata */}
        <div className="bg-white border rounded-lg p-4 flex flex-col gap-4">
          <div>
            <label className="block text-sm font-medium mb-1">Title</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full border rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-black"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Description</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full border rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-black"
              rows={2}
              placeholder="Optional instructions for respondents"
            />
          </div>
        </div>

        {/* Test settings */}
        <div className="bg-white border rounded-lg p-4 flex flex-col gap-3">
          <h2 className="font-semibold text-sm text-gray-700">Settings</h2>

          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={shuffleQuestions}
              onChange={(e) => setShuffleQuestions(e.target.checked)}
              className="w-4 h-4 accent-black"
            />
            <span className="text-sm">Shuffle question order for each respondent</span>
          </label>

          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={allowMultipleSubmissions}
              onChange={(e) => setAllowMultipleSubmissions(e.target.checked)}
              className="w-4 h-4 accent-black"
            />
            <span className="text-sm">Allow multiple submissions from same respondent</span>
          </label>

          <div className="flex items-center gap-3">
            <label className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={timeLimitEnabled}
                onChange={(e) => setTimeLimitEnabled(e.target.checked)}
                className="w-4 h-4 accent-black"
              />
              <span className="text-sm">Time limit:</span>
            </label>
            {timeLimitEnabled && (
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  value={timeLimit}
                  onChange={(e) => setTimeLimit(Math.max(1, Number(e.target.value)))}
                  className="w-20 border rounded px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-black"
                  min={1}
                  max={180}
                />
                <span className="text-sm text-gray-500">minutes</span>
              </div>
            )}
          </div>
        </div>

        {/* Questions */}
        <div className="flex flex-col gap-4">
          <h2 className="font-semibold">Questions</h2>

          {questions.map((question, questionIndex) => (
            <div key={questionIndex} className="bg-white border rounded-lg p-4 flex flex-col gap-3">
              {/* Question header */}
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium text-gray-500">Q{questionIndex + 1}</span>
                <div className="flex items-center gap-1 ml-auto">
                  <button
                    type="button"
                    onClick={() => moveQuestion(questionIndex, "up")}
                    disabled={questionIndex === 0}
                    className="p-1 text-gray-400 hover:text-black disabled:opacity-20 disabled:cursor-not-allowed"
                    title="Move up"
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    onClick={() => moveQuestion(questionIndex, "down")}
                    disabled={questionIndex === questions.length - 1}
                    className="p-1 text-gray-400 hover:text-black disabled:opacity-20 disabled:cursor-not-allowed"
                    title="Move down"
                  >
                    ↓
                  </button>
                  {questions.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeQuestion(questionIndex)}
                      className="p-1 text-gray-400 hover:text-red-500 text-sm ml-1"
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>

              {/* Question text */}
              <input
                type="text"
                value={question.text}
                onChange={(e) => updateQuestion(questionIndex, { text: e.target.value })}
                placeholder="Question text"
                className="w-full border rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-black"
                required
              />

              {/* Description/hint */}
              <input
                type="text"
                value={question.description}
                onChange={(e) => updateQuestion(questionIndex, { description: e.target.value })}
                placeholder="Hint / description (optional)"
                className="w-full border rounded px-3 py-1.5 text-sm text-gray-600 focus:outline-none focus:ring-2 focus:ring-black"
              />

              {/* Type selector */}
              <div className="flex items-center gap-3 flex-wrap">
                <select
                  value={question.type}
                  onChange={(e) =>
                    updateQuestion(questionIndex, { type: e.target.value as QuestionType, options: [] })
                  }
                  className="border rounded px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-black"
                >
                  {(Object.entries(TYPE_LABELS) as [QuestionType, string][]).map(([value, label]) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
                </select>

                <label className="flex items-center gap-2 text-sm cursor-pointer ml-auto">
                  <input
                    type="checkbox"
                    checked={question.required}
                    onChange={(e) => updateQuestion(questionIndex, { required: e.target.checked })}
                    className="w-3.5 h-3.5 accent-black"
                  />
                  Required
                </label>
              </div>

              {/* Scale config */}
              {question.type === "scale" && (
                <div className="flex items-center gap-3 text-sm">
                  <span className="text-gray-600">Range:</span>
                  <input
                    type="number"
                    value={question.scaleMin}
                    onChange={(e) => updateQuestion(questionIndex, { scaleMin: Number(e.target.value) })}
                    className="w-16 border rounded px-2 py-1 text-center focus:outline-none focus:ring-2 focus:ring-black"
                    min={0}
                    max={question.scaleMax - 1}
                  />
                  <span className="text-gray-400">to</span>
                  <input
                    type="number"
                    value={question.scaleMax}
                    onChange={(e) => updateQuestion(questionIndex, { scaleMax: Number(e.target.value) })}
                    className="w-16 border rounded px-2 py-1 text-center focus:outline-none focus:ring-2 focus:ring-black"
                    min={question.scaleMin + 1}
                    max={10}
                  />
                  <span className="text-gray-400 text-xs">
                    (preview: {Array.from({ length: question.scaleMax - question.scaleMin + 1 }, (_, i) => question.scaleMin + i).join(" · ")})
                  </span>
                </div>
              )}

              {/* Options for choice types */}
              {(question.type === "single-choice" || question.type === "multiple-choice") && (
                <div className="flex flex-col gap-2">
                  {question.options.map((option, optionIndex) => (
                    <div key={optionIndex} className="flex items-center gap-2">
                      <div className="w-4 h-4 shrink-0 border rounded-full border-gray-300" />
                      <input
                        type="text"
                        value={option}
                        onChange={(e) => updateOption(questionIndex, optionIndex, e.target.value)}
                        placeholder={`Option ${optionIndex + 1}`}
                        className="flex-1 border rounded px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-black"
                      />
                      <button
                        type="button"
                        onClick={() => removeOption(questionIndex, optionIndex)}
                        className="text-gray-400 hover:text-red-500 text-sm"
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() => addOption(questionIndex)}
                    className="text-sm text-gray-500 hover:text-black self-start"
                  >
                    + Add option
                  </button>
                </div>
              )}
            </div>
          ))}

          <button
            type="button"
            onClick={addQuestion}
            className="py-2 border border-dashed rounded text-gray-600 hover:text-black hover:border-black text-sm transition-colors"
          >
            + Add question
          </button>
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="py-2 bg-black text-white rounded font-medium disabled:opacity-50"
        >
          {isSubmitting ? "Creating..." : "Create Test"}
        </button>
      </form>
    </div>
  );
}
