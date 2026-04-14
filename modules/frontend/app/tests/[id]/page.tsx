"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useParams } from "next/navigation";
import { ApiClient } from "@/lib/api-client";
import type { Test, TestSubmission } from "@core/types";

type AnswerMap = Record<string, string>;

export default function TestPage() {
  const params = useParams<{ id: string }>();
  const testId = params.id;

  const [test, setTest] = useState<Test | null>(null);
  const [answers, setAnswers] = useState<AnswerMap>({});
  const [submission, setSubmission] = useState<TestSubmission | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    ApiClient.tests
      .getById(testId)
      .then((loadedTest) => {
        setTest(loadedTest);
        const initialAnswers: AnswerMap = {};
        loadedTest.questions.forEach((question) => {
          initialAnswers[question.id] = "";
        });
        setAnswers(initialAnswers);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load test"))
      .finally(() => setIsLoading(false));
  }, [testId]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!test) return;

    setIsSubmitting(true);
    setError("");

    try {
      const result = await ApiClient.tests.submit(testId, {
        testId,
        answers: Object.entries(answers).map(([questionId, value]) => ({
          questionId,
          value,
        })),
      });
      setSubmission(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Submission failed");
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleAnswerChange(questionId: string, value: string) {
    setAnswers((previous) => ({ ...previous, [questionId]: value }));
  }

  if (isLoading) return <div className="p-8 text-gray-500">Loading test...</div>;
  if (!test) return <div className="p-8 text-red-500">{error || "Test not found"}</div>;

  if (submission) {
    return (
      <div className="max-w-2xl mx-auto p-8">
        <h1 className="text-2xl font-bold mb-2">{test.title}</h1>
        <p className="text-green-600 font-medium mb-6">Submitted successfully</p>

        <div className="flex flex-col gap-4">
          {submission.answers.map((answer) => {
            const question = test.questions.find((q) => q.id === answer.questionId);
            const detection = answer.aiDetectionResult;

            return (
              <div key={answer.id} className="bg-white border rounded-lg p-4">
                <p className="font-medium mb-2">{question?.text}</p>
                <p className="text-gray-700 mb-3 whitespace-pre-wrap">{answer.value}</p>

                {detection && (
                  <div
                    className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-sm font-medium ${
                      detection.label === "ai"
                        ? "bg-red-50 text-red-700 border border-red-200"
                        : "bg-green-50 text-green-700 border border-green-200"
                    }`}
                  >
                    <span className="capitalize">{detection.label}</span>
                    <span className="opacity-75">
                      {(detection.probability * 100).toFixed(1)}% AI probability
                    </span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto p-8">
      <h1 className="text-2xl font-bold mb-1">{test.title}</h1>
      {test.description && <p className="text-gray-500 mb-6">{test.description}</p>}

      {error && (
        <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded text-red-700 text-sm">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="flex flex-col gap-5">
        {test.questions.map((question, index) => (
          <div key={question.id} className="bg-white border rounded-lg p-4">
            <p className="font-medium mb-3">
              {index + 1}. {question.text}
            </p>

            {question.type === "open-ended" && (
              <textarea
                value={answers[question.id] ?? ""}
                onChange={(e) => handleAnswerChange(question.id, e.target.value)}
                rows={4}
                className="w-full border rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-black"
                placeholder="Your answer..."
                required
              />
            )}

            {question.type === "single-choice" && question.options && (
              <div className="flex flex-col gap-2">
                {question.options.map((option) => (
                  <label key={option} className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name={question.id}
                      value={option}
                      checked={answers[question.id] === option}
                      onChange={() => handleAnswerChange(question.id, option)}
                      required
                    />
                    <span>{option}</span>
                  </label>
                ))}
              </div>
            )}

            {question.type === "multiple-choice" && question.options && (
              <div className="flex flex-col gap-2">
                {question.options.map((option) => {
                  const selected = (answers[question.id] ?? "").split(",").filter(Boolean);
                  const isChecked = selected.includes(option);
                  return (
                    <label key={option} className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        value={option}
                        checked={isChecked}
                        onChange={() => {
                          const next = isChecked
                            ? selected.filter((s) => s !== option)
                            : [...selected, option];
                          handleAnswerChange(question.id, next.join(","));
                        }}
                      />
                      <span>{option}</span>
                    </label>
                  );
                })}
              </div>
            )}
          </div>
        ))}

        <button
          type="submit"
          disabled={isSubmitting}
          className="py-2 bg-black text-white rounded font-medium disabled:opacity-50"
        >
          {isSubmitting ? "Submitting..." : "Submit"}
        </button>
      </form>
    </div>
  );
}
