"use client";

import { useEffect, useState, useRef, type FormEvent } from "react";
import { useParams } from "next/navigation";
import { ApiClient } from "@/lib/api-client";
import type { Test, TestSubmission, Question, TypingEvent, QuestionTypingHistory } from "@core/types";

type AnswerMap = Record<string, string>;

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function ScaleInput({ question, value, onChange }: {
  question: Question;
  value: string;
  onChange: (v: string) => void;
}) {
  const min = Number(question.options?.[0] ?? 1);
  const max = Number(question.options?.[1] ?? 5);
  const steps = Array.from({ length: max - min + 1 }, (_, i) => min + i);

  return (
    <div className="flex flex-col gap-2">
      <div className="flex gap-2 flex-wrap">
        {steps.map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => onChange(String(n))}
            className={`w-10 h-10 rounded border text-sm font-medium transition-colors ${
              value === String(n)
                ? "bg-black text-white border-black"
                : "border-gray-300 hover:border-gray-500"
            }`}
          >
            {n}
          </button>
        ))}
      </div>
      <div className="flex justify-between text-xs text-gray-400 px-1">
        <span>{min}</span>
        <span>{max}</span>
      </div>
    </div>
  );
}

function Timer({ seconds, onExpire }: { seconds: number; onExpire: () => void }) {
  const [remaining, setRemaining] = useState(seconds);
  const expiredRef = useRef(false);

  useEffect(() => {
    const interval = setInterval(() => {
      setRemaining((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          if (!expiredRef.current) {
            expiredRef.current = true;
            onExpire();
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [onExpire]);

  const minutes = Math.floor(remaining / 60);
  const secs = remaining % 60;
  const isLow = remaining < 60;

  return (
    <div className={`font-mono text-sm px-3 py-1.5 rounded border ${isLow ? "bg-red-50 border-red-200 text-red-600" : "bg-gray-50 border-gray-200 text-gray-600"}`}>
      {String(minutes).padStart(2, "0")}:{String(secs).padStart(2, "0")}
    </div>
  );
}

// ─── Typing tracker hook ───────────────────────────────────────────────────────

function useTypingTracker() {
  const eventsRef = useRef<Record<string, TypingEvent[]>>({});
  const startRef = useRef<Record<string, number>>({});
  const prevLenRef = useRef<Record<string, number>>({});
  const pasteNextRef = useRef<Record<string, boolean>>({});

  function onPaste(questionId: string) {
    pasteNextRef.current[questionId] = true;
  }

  function onInput(questionId: string, newValue: string) {
    const now = Date.now();

    if (!startRef.current[questionId]) {
      startRef.current[questionId] = now;
      eventsRef.current[questionId] = [];
      prevLenRef.current[questionId] = 0;
    }

    const delta = newValue.length - (prevLenRef.current[questionId] ?? 0);
    prevLenRef.current[questionId] = newValue.length;

    if (delta === 0) return;

    const isPaste = delta > 0 && (pasteNextRef.current[questionId] ?? false);
    pasteNextRef.current[questionId] = false;

    const type: TypingEvent["type"] =
      delta < 0 ? "delete" : isPaste ? "paste" : "type";

    eventsRef.current[questionId] = [
      ...(eventsRef.current[questionId] ?? []),
      { t: now - startRef.current[questionId], type, delta },
    ];
  }

  function getHistory(questionId: string): QuestionTypingHistory | undefined {
    const events = eventsRef.current[questionId];
    if (!events || events.length === 0) return undefined;
    return {
      events,
      totalMs: events[events.length - 1].t,
    };
  }

  return { onPaste, onInput, getHistory };
}

// ─── Page ──────────────────────────────────────────────────────────────────────

export default function TestPage() {
  const params = useParams<{ id: string }>();
  const testId = params.id;

  const [test, setTest] = useState<Test | null>(null);
  const [displayedQuestions, setDisplayedQuestions] = useState<Question[]>([]);
  const [answers, setAnswers] = useState<AnswerMap>({});
  const [submission, setSubmission] = useState<TestSubmission | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [expired, setExpired] = useState(false);

  const typing = useTypingTracker();

  useEffect(() => {
    ApiClient.tests
      .getById(testId)
      .then((loadedTest) => {
        setTest(loadedTest);
        const questions = loadedTest.shuffleQuestions
          ? shuffle(loadedTest.questions)
          : loadedTest.questions;
        setDisplayedQuestions(questions);
        const initialAnswers: AnswerMap = {};
        questions.forEach((q) => { initialAnswers[q.id] = ""; });
        setAnswers(initialAnswers);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load test"))
      .finally(() => setIsLoading(false));
  }, [testId]);

  async function handleSubmit(event?: FormEvent) {
    event?.preventDefault();
    if (!test) return;

    setIsSubmitting(true);
    setError("");

    try {
      const result = await ApiClient.tests.submit(testId, {
        testId,
        answers: Object.entries(answers).map(([questionId, value]) => ({
          questionId,
          value,
          typingHistory: typing.getHistory(questionId),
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
    typing.onInput(questionId, value);
    setAnswers((prev) => ({ ...prev, [questionId]: value }));
  }

  function handleMultiChoiceChange(questionId: string, option: string, checked: boolean) {
    const selected = (answers[questionId] ?? "").split(",").filter(Boolean);
    const next = checked
      ? [...selected, option]
      : selected.filter((s) => s !== option);
    handleAnswerChange(questionId, next.join(","));
  }

  if (isLoading) return <div className="p-8 text-gray-500">Loading test...</div>;
  if (!test) return <div className="p-8 text-red-500">{error || "Test not found"}</div>;

  if (submission) {
    return (
      <div className="max-w-2xl mx-auto p-8">
        <h1 className="text-2xl font-bold mb-1">{test.title}</h1>
        <p className="text-green-600 font-medium mb-6">Submitted successfully</p>

        <div className="flex flex-col gap-4">
          {submission.answers.map((answer) => {
            const question = test.questions.find((q) => q.id === answer.questionId);
            const detection = answer.aiDetectionResult;

            return (
              <div key={answer.id} className="bg-white border rounded-lg p-4">
                <p className="font-medium mb-2 text-sm text-gray-700">{question?.text}</p>
                <p className="text-gray-800 mb-3 whitespace-pre-wrap">{answer.value || "—"}</p>

                {detection && (
                  <div
                    className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-sm font-medium ${
                      detection.label === "ai"
                        ? "bg-red-50 text-red-700 border border-red-200"
                        : detection.label === "uncertain"
                        ? "bg-yellow-50 text-yellow-700 border border-yellow-200"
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
      <div className="flex items-start justify-between gap-4 mb-1">
        <h1 className="text-2xl font-bold">{test.title}</h1>
        {test.timeLimit && !expired && (
          <Timer
            seconds={test.timeLimit * 60}
            onExpire={() => {
              setExpired(true);
              handleSubmit();
            }}
          />
        )}
      </div>
      {test.description && <p className="text-gray-500 mb-1">{test.description}</p>}

      {expired && (
        <p className="text-red-500 text-sm mb-4">Time is up — your answers were submitted automatically.</p>
      )}

      <p className="text-xs text-gray-400 mb-6">
        {test.questions.length} question{test.questions.length !== 1 ? "s" : ""}
        {test.timeLimit ? ` · ${test.timeLimit} min` : ""}
      </p>

      {error && (
        <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded text-red-700 text-sm">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="flex flex-col gap-5">
        {displayedQuestions.map((question, index) => (
          <div key={question.id} className="bg-white border rounded-lg p-4">
            <div className="flex items-start justify-between gap-2 mb-1">
              <p className="font-medium">
                {index + 1}. {question.text}
                {!question.required && (
                  <span className="ml-2 text-xs font-normal text-gray-400">(optional)</span>
                )}
              </p>
            </div>
            {question.description && (
              <p className="text-sm text-gray-500 mb-3">{question.description}</p>
            )}

            {!question.description && <div className="mb-3" />}

            {(question.type === "open-ended" || question.type === "short-text") && (
              question.type === "open-ended" ? (
                <textarea
                  value={answers[question.id] ?? ""}
                  onChange={(e) => handleAnswerChange(question.id, e.target.value)}
                  onPaste={() => typing.onPaste(question.id)}
                  rows={4}
                  className="w-full border rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-black"
                  placeholder="Your answer..."
                  required={question.required}
                />
              ) : (
                <input
                  type="text"
                  value={answers[question.id] ?? ""}
                  onChange={(e) => handleAnswerChange(question.id, e.target.value)}
                  onPaste={() => typing.onPaste(question.id)}
                  className="w-full border rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-black"
                  placeholder="Your answer..."
                  required={question.required}
                />
              )
            )}

            {question.type === "scale" && (
              <>
                <ScaleInput
                  question={question}
                  value={answers[question.id] ?? ""}
                  onChange={(v) => handleAnswerChange(question.id, v)}
                />
                {question.required && (
                  <input
                    type="text"
                    value={answers[question.id] ?? ""}
                    required
                    readOnly
                    className="sr-only"
                    aria-hidden
                    tabIndex={-1}
                  />
                )}
              </>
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
                      required={question.required}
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
                  return (
                    <label key={option} className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        value={option}
                        checked={selected.includes(option)}
                        onChange={(e) => handleMultiChoiceChange(question.id, option, e.target.checked)}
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
          disabled={isSubmitting || expired}
          className="py-2 bg-black text-white rounded font-medium disabled:opacity-50"
        >
          {isSubmitting ? "Submitting..." : "Submit"}
        </button>
      </form>
    </div>
  );
}
