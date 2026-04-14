"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ApiClient } from "@/lib/api-client";
import type { QuestionType } from "@core/types";

interface QuestionDraft {
  text: string;
  type: QuestionType;
  options: string[];
}

const EMPTY_QUESTION: QuestionDraft = {
  text: "",
  type: "open-ended",
  options: [],
};

export default function CreateTestPage() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [questions, setQuestions] = useState<QuestionDraft[]>([{ ...EMPTY_QUESTION }]);
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  function addQuestion() {
    setQuestions((previous) => [...previous, { ...EMPTY_QUESTION }]);
  }

  function removeQuestion(index: number) {
    setQuestions((previous) => previous.filter((_, i) => i !== index));
  }

  function updateQuestion(index: number, patch: Partial<QuestionDraft>) {
    setQuestions((previous) =>
      previous.map((question, i) => (i === index ? { ...question, ...patch } : question))
    );
  }

  function addOption(questionIndex: number) {
    updateQuestion(questionIndex, {
      options: [...questions[questionIndex].options, ""],
    });
  }

  function updateOption(questionIndex: number, optionIndex: number, value: string) {
    const updatedOptions = [...questions[questionIndex].options];
    updatedOptions[optionIndex] = value;
    updateQuestion(questionIndex, { options: updatedOptions });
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
        questions: questions.map((question, index) => ({
          text: question.text,
          type: question.type,
          options: question.options.filter(Boolean),
          order: index,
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
            />
          </div>
        </div>

        <div className="flex flex-col gap-4">
          <h2 className="font-semibold">Questions</h2>

          {questions.map((question, questionIndex) => (
            <div key={questionIndex} className="bg-white border rounded-lg p-4 flex flex-col gap-3">
              <div className="flex items-start justify-between gap-3">
                <span className="text-sm text-gray-500 mt-2">Q{questionIndex + 1}</span>
                <div className="flex-1 flex flex-col gap-3">
                  <input
                    type="text"
                    value={question.text}
                    onChange={(e) => updateQuestion(questionIndex, { text: e.target.value })}
                    placeholder="Question text"
                    className="w-full border rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-black"
                    required
                  />
                  <select
                    value={question.type}
                    onChange={(e) =>
                      updateQuestion(questionIndex, { type: e.target.value as QuestionType, options: [] })
                    }
                    className="border rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-black"
                  >
                    <option value="open-ended">Open-ended (text answer)</option>
                    <option value="single-choice">Single choice (radio)</option>
                    <option value="multiple-choice">Multiple choice (checkboxes)</option>
                  </select>

                  {(question.type === "single-choice" || question.type === "multiple-choice") && (
                    <div className="flex flex-col gap-2">
                      {question.options.map((option, optionIndex) => (
                        <div key={optionIndex} className="flex items-center gap-2">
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
                            Remove
                          </button>
                        </div>
                      ))}
                      <button
                        type="button"
                        onClick={() => addOption(questionIndex)}
                        className="text-sm text-gray-600 hover:text-black self-start"
                      >
                        + Add option
                      </button>
                    </div>
                  )}
                </div>
                {questions.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeQuestion(questionIndex)}
                    className="text-gray-400 hover:text-red-500 text-sm mt-2"
                  >
                    Remove
                  </button>
                )}
              </div>
            </div>
          ))}

          <button
            type="button"
            onClick={addQuestion}
            className="py-2 border border-dashed rounded text-gray-600 hover:text-black hover:border-black text-sm"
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
