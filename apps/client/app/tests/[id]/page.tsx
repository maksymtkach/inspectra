"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useParams } from "next/navigation";
import { ApiClient } from "@/lib/api-client";
import { SESSION_STORAGE_KEYS } from "@/lib/constants";
import { useTypingTracker } from "@/hooks/use-typing-tracker";
import { Button, Card, Input, SectionLabel, Textarea } from "@/components/ui";
import type {
  AnswerValue,
  Question,
  SubmissionCompletionReason,
  Test,
  TestSubmission,
} from "@core/types";
import { COMPLETION_REASON, QUESTION_TYPES } from "@core/constants";
import { getScaleRange, isAnswerEmpty, isChoiceQuestionType } from "@core/utils";

const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL ?? "http://localhost:3001";

type AnswerMap = Record<string, AnswerValue>;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function buildInitialAnswers(questions: Question[]): AnswerMap {
  return questions.reduce<AnswerMap>((result, question) => {
    result[question.id] = question.type === QUESTION_TYPES.MULTIPLE_CHOICE ? [] : "";
    return result;
  }, {});
}

function formatDuration(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

function ScaleInput({
  question,
  value,
  onChange,
}: {
  question: Question;
  value: string;
  onChange: (value: string) => void;
}) {
  const values = getScaleRange(question);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        {values.map((scaleValue) => {
          const isActive = value === String(scaleValue);
          return (
            <button
              key={scaleValue}
              type="button"
              onClick={() => onChange(String(scaleValue))}
              className={`flex h-11 w-11 items-center justify-center border text-sm font-medium transition-colors ${
                isActive
                  ? "border-neutral-950 bg-neutral-950 text-white"
                  : "border-neutral-300 bg-white text-neutral-700 hover:border-neutral-950"
              }`}
            >
              {scaleValue}
            </button>
          );
        })}
      </div>
      <div className="flex justify-between text-xs text-neutral-400">
        <span>{values[0]}</span>
        <span>{values[values.length - 1]}</span>
      </div>
    </div>
  );
}

function TimerPanel({
  remainingSeconds,
  totalSeconds,
}: {
  remainingSeconds: number;
  totalSeconds: number;
}) {
  const isLow = remainingSeconds <= Math.min(60, Math.floor(totalSeconds * 0.15));

  return (
    <div
      className={`border px-4 py-3 ${
        isLow
          ? "border-red-200 bg-red-50 text-red-700"
          : "border-neutral-200 bg-white text-neutral-700"
      }`}
    >
      <SectionLabel as="div" className={isLow ? "text-red-500" : ""}>
        Таймер тесту
      </SectionLabel>
      <p className="mt-2 font-mono text-2xl tracking-[-0.03em]">
        {formatDuration(remainingSeconds)}
      </p>
      <p className="mt-1 text-xs text-neutral-500">
        Час відраховується від моменту початку проходження.
      </p>
    </div>
  );
}

function CompletionStatusLabel({
  reason,
}: {
  reason: TestSubmission["completionReason"];
}): string {
  if (reason === COMPLETION_REASON.TIME_EXPIRED) return "Завершено за таймером";
  if (reason === COMPLETION_REASON.STRICT_EXIT) return "Сесію завершено при виході";
  return "Надіслано вручну";
}

function ReviewStatusLabel({
  status,
}: {
  status: TestSubmission["reviewStatus"];
}): string {
  if (status === "fully-checked") return "Повністю перевірено";
  if (status === "partially-checked") return "Частково перевірено";
  return "Очікує перевірки викладачем";
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default function TestPage() {
  const { id: testId } = useParams<{ id: string }>();

  const [test, setTest] = useState<Test | null>(null);
  const [displayedQuestions, setDisplayedQuestions] = useState<Question[]>([]);
  const [answers, setAnswers] = useState<AnswerMap>({});
  const [submission, setSubmission] = useState<TestSubmission | null>(null);
  const [sessionStartedAt, setSessionStartedAt] = useState<string | null>(null);
  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [expiredNotice, setExpiredNotice] = useState(false);

  const typing = useTypingTracker();
  const autoSubmitFiredRef = useRef(false);
  const isSubmittingRef = useRef(false);
  const sessionClosedRef = useRef(false);
  const answersRef = useRef<AnswerMap>({});
  const displayedQuestionsRef = useRef<Question[]>([]);
  const testRef = useRef<Test | null>(null);

  const totalTimeSeconds = useMemo(
    () => (test?.timeLimit ? test.timeLimit * 60 : null),
    [test?.timeLimit]
  );

  // Load test and restore session
  useEffect(() => {
    let isMounted = true;

    ApiClient.tests
      .getById(testId)
      .then((loadedTest) => {
        if (!isMounted) return;

        const orderedQuestions = (() => {
          if (!loadedTest.shuffleQuestions) return loadedTest.questions;

          const storedOrder = window.sessionStorage.getItem(SESSION_STORAGE_KEYS.testOrder(testId));
          if (!storedOrder) {
            const shuffled = shuffleArray(loadedTest.questions);
            window.sessionStorage.setItem(
              SESSION_STORAGE_KEYS.testOrder(testId),
              JSON.stringify(shuffled.map((q) => q.id))
            );
            return shuffled;
          }

          const orderedIds = JSON.parse(storedOrder) as string[];
          const byId = new Map(loadedTest.questions.map((q) => [q.id, q]));
          return orderedIds
            .map((id) => byId.get(id))
            .filter((q): q is Question => Boolean(q));
        })();

        const fallbackAnswers = buildInitialAnswers(orderedQuestions);
        const storedAnswersRaw = window.sessionStorage.getItem(SESSION_STORAGE_KEYS.testAnswers(testId));
        const storedAnswers = storedAnswersRaw ? (JSON.parse(storedAnswersRaw) as AnswerMap) : {};
        const mergedAnswers = orderedQuestions.reduce<AnswerMap>((acc, q) => {
          acc[q.id] = storedAnswers[q.id] !== undefined ? storedAnswers[q.id] : fallbackAnswers[q.id];
          return acc;
        }, {});

        const storedSession = window.sessionStorage.getItem(SESSION_STORAGE_KEYS.testSession(testId));
        const startedAt = storedSession ?? new Date().toISOString();
        if (!storedSession) {
          window.sessionStorage.setItem(SESSION_STORAGE_KEYS.testSession(testId), startedAt);
        }

        setTest(loadedTest);
        setDisplayedQuestions(orderedQuestions);
        setAnswers(mergedAnswers);
        setSessionStartedAt(startedAt);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Не вдалося завантажити тест"))
      .finally(() => setIsLoading(false));

    return () => { isMounted = false; };
  }, [testId]);

  // Keep mutable refs in sync for use inside event handlers and strict-mode callbacks
  useEffect(() => {
    if (!displayedQuestions.length) return;
    answersRef.current = answers;
    displayedQuestionsRef.current = displayedQuestions;
    testRef.current = test;
    window.sessionStorage.setItem(SESSION_STORAGE_KEYS.testAnswers(testId), JSON.stringify(answers));
  }, [answers, displayedQuestions, test, testId]);

  useEffect(() => { displayedQuestionsRef.current = displayedQuestions; }, [displayedQuestions]);
  useEffect(() => { testRef.current = test; }, [test]);

  // ---------------------------------------------------------------------------
  // Submission helpers
  // ---------------------------------------------------------------------------

  function clearSession() {
    window.sessionStorage.removeItem(SESSION_STORAGE_KEYS.testSession(testId));
    window.sessionStorage.removeItem(SESSION_STORAGE_KEYS.testAnswers(testId));
    window.sessionStorage.removeItem(SESSION_STORAGE_KEYS.testOrder(testId));
  }

  function buildSubmissionPayload(completionReason: SubmissionCompletionReason) {
    if (!sessionStartedAt) return null;
    return {
      testId,
      startedAt: sessionStartedAt,
      completionReason,
      answers: displayedQuestionsRef.current.map((question) => ({
        questionId: question.id,
        value: answersRef.current[question.id] ?? (question.type === QUESTION_TYPES.MULTIPLE_CHOICE ? [] : ""),
        typingHistory:
          question.type === QUESTION_TYPES.OPEN_ENDED || question.type === QUESTION_TYPES.SHORT_TEXT
            ? typing.getHistory(question.id)
            : undefined,
      })),
    };
  }

  // Strict mode: beacon the current answers when the student leaves the page
  function finalizeStrictSessionOnLeave() {
    if (
      !testRef.current?.strictModeEnabled ||
      !sessionStartedAt ||
      submission ||
      sessionClosedRef.current ||
      isSubmittingRef.current
    ) {
      return;
    }

    const payload = buildSubmissionPayload(COMPLETION_REASON.STRICT_EXIT);
    if (!payload) return;

    sessionClosedRef.current = true;
    clearSession();

    if (typeof navigator?.sendBeacon === "function") {
      navigator.sendBeacon(
        `${BACKEND_URL}/tests/${testId}/submit`,
        new Blob([JSON.stringify(payload)], { type: "application/json" })
      );
    }
  }

  // ---------------------------------------------------------------------------
  // Effects
  // ---------------------------------------------------------------------------

  // Countdown timer
  useEffect(() => {
    if (!totalTimeSeconds || !sessionStartedAt || submission) {
      setRemainingSeconds(totalTimeSeconds);
      return;
    }

    function tick() {
      const deadline = new Date(sessionStartedAt!).getTime() + totalTimeSeconds! * 1000;
      const next = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setRemainingSeconds(next);

      if (next === 0 && !autoSubmitFiredRef.current && !isSubmittingRef.current) {
        autoSubmitFiredRef.current = true;
        setExpiredNotice(true);
      }
    }

    tick();
    const interval = window.setInterval(tick, 1000);
    return () => window.clearInterval(interval);
  }, [sessionStartedAt, submission, totalTimeSeconds]);

  // Auto-submit when timer expires
  useEffect(() => {
    if (!expiredNotice || !test || submission) return;
    void handleSubmit(undefined, COMPLETION_REASON.TIME_EXPIRED);
  }, [expiredNotice, submission, test]);

  // Strict mode pagehide listener
  useEffect(() => {
    if (!test?.strictModeEnabled || !sessionStartedAt || submission) return;

    window.addEventListener("pagehide", finalizeStrictSessionOnLeave);
    return () => {
      window.removeEventListener("pagehide", finalizeStrictSessionOnLeave);
      finalizeStrictSessionOnLeave();
    };
  }, [sessionStartedAt, submission, test?.strictModeEnabled]);

  // ---------------------------------------------------------------------------
  // Answer handlers
  // ---------------------------------------------------------------------------

  function updateAnswer(questionId: string, value: AnswerValue) {
    setAnswers((current) => ({ ...current, [questionId]: value }));
  }

  function handleTextAnswerChange(questionId: string, value: string) {
    typing.onInput(questionId, value);
    updateAnswer(questionId, value);
  }

  function handleMultipleChoiceChange(questionId: string, option: string, checked: boolean) {
    const current = Array.isArray(answers[questionId]) ? [...answers[questionId]] : [];
    const next = checked
      ? Array.from(new Set([...current, option]))
      : current.filter((a) => a !== option);
    updateAnswer(questionId, next);
  }

  function validateRequiredAnswers() {
    const missing = displayedQuestions.find(
      (q) => q.required && isAnswerEmpty(answers[q.id] ?? "")
    );
    if (missing) throw new Error(`Заповніть обов'язкове питання: "${missing.text}"`);
  }

  async function handleSubmit(
    event?: FormEvent,
    completionReason: SubmissionCompletionReason = COMPLETION_REASON.MANUAL
  ) {
    event?.preventDefault();
    if (!test || !sessionStartedAt || isSubmittingRef.current) return;

    isSubmittingRef.current = true;
    setIsSubmitting(true);
    setError("");

    try {
      if (completionReason === COMPLETION_REASON.MANUAL) validateRequiredAnswers();

      const payload = buildSubmissionPayload(completionReason) ?? {
        testId,
        startedAt: sessionStartedAt,
        completionReason,
        answers: [],
      };

      const result = await ApiClient.tests.submit(testId, payload);
      sessionClosedRef.current = true;
      clearSession();
      setSubmission(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не вдалося надіслати відповіді");
      autoSubmitFiredRef.current = false;
      if (completionReason === COMPLETION_REASON.TIME_EXPIRED) setExpiredNotice(false);
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  }

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------

  if (isLoading) {
    return <div className="page-shell text-sm text-neutral-400">Завантаження тесту...</div>;
  }

  if (!test) {
    return <div className="page-shell text-sm text-red-500">{error || "Тест не знайдено"}</div>;
  }

  if (submission) {
    return (
      <div className="page-shell">
        <div className="page-heading">
          <SectionLabel as="div" className="mb-1">
            Тест завершено
          </SectionLabel>
          <h1 className="page-title">{test.title}</h1>
          <p className="page-intro">
            Відповіді збережено. Нижче показано підсумок проходження і зафіксовані відповіді.
          </p>
        </div>

        <div className="mb-6 grid gap-4 md:grid-cols-4">
          <Card padding="lg" className="section-card">
            <SectionLabel as="div">Статус</SectionLabel>
            <p className="mt-2 text-lg font-medium text-neutral-950">
              {CompletionStatusLabel({ reason: submission.completionReason })}
            </p>
          </Card>
          <Card padding="lg" className="section-card">
            <SectionLabel as="div">Результат</SectionLabel>
            <p className="mt-2 text-lg font-medium text-neutral-950">
              {submission.score}/{submission.maxScore} балів
            </p>
          </Card>
          <Card padding="lg" className="section-card">
            <SectionLabel as="div">Час</SectionLabel>
            <p className="mt-2 text-lg font-medium text-neutral-950">
              {submission.timeSpentSeconds ? formatDuration(submission.timeSpentSeconds) : "—"}
            </p>
          </Card>
          <Card padding="lg" className="section-card">
            <SectionLabel as="div">Перевірка</SectionLabel>
            <p className="mt-2 text-lg font-medium text-neutral-950">
              {ReviewStatusLabel({ status: submission.reviewStatus })}
            </p>
          </Card>
        </div>

        <div className="flex flex-col gap-4">
          {submission.answers.map((answer, index) => {
            const question = test.questions.find((q) => q.id === answer.questionId);
            const formattedValue = Array.isArray(answer.value)
              ? answer.value.join(", ")
              : answer.value;

            return (
              <Card key={answer.id} padding="lg" className="section-card">
                <SectionLabel as="div" className="mb-2">
                  Питання {index + 1}
                </SectionLabel>
                <h2 className="text-lg font-medium tracking-[-0.02em] text-neutral-950">
                  {question?.text}
                </h2>
                <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-neutral-700">
                  {formattedValue || "—"}
                </p>

                {(answer.awardedPoints !== undefined || answer.isCorrect !== undefined) && (
                  <div className="mt-4 flex flex-wrap gap-3 text-sm">
                    <span className="border border-neutral-200 bg-neutral-50 px-3 py-2 text-neutral-700">
                      Балів: {answer.awardedPoints ?? 0}
                    </span>
                    {answer.isCorrect !== undefined && (
                      <span
                        className={`border px-3 py-2 ${
                          answer.isCorrect
                            ? "border-green-200 bg-green-50 text-green-700"
                            : "border-red-200 bg-red-50 text-red-700"
                        }`}
                      >
                        {answer.isCorrect ? "Правильно" : "Неправильно"}
                      </span>
                    )}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="page-shell">
      <div className="page-heading">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_260px] lg:items-start">
          <div>
            <SectionLabel as="div" className="mb-1">
              {test.ownerName ? `Тест від ${test.ownerName}` : "Проходження тесту"}
            </SectionLabel>
            <h1 className="page-title">{test.title}</h1>
            {test.description && <p className="page-intro">{test.description}</p>}

            <div className="mt-4 flex flex-wrap gap-3 text-xs text-neutral-500">
              <span className="border border-neutral-200 bg-white px-2.5 py-1">
                {displayedQuestions.length} питань
              </span>
              <span className="border border-neutral-200 bg-white px-2.5 py-1">
                До {test.questions.reduce((sum, q) => sum + q.points, 0)} балів
              </span>
              {test.timeLimit && (
                <span className="border border-neutral-200 bg-white px-2.5 py-1">
                  Ліміт {test.timeLimit} хв
                </span>
              )}
              {test.strictModeEnabled && (
                <span className="border border-red-200 bg-red-50 px-2.5 py-1 text-red-700">
                  Строгий режим
                </span>
              )}
            </div>
          </div>

          {totalTimeSeconds && remainingSeconds !== null && (
            <TimerPanel remainingSeconds={remainingSeconds} totalSeconds={totalTimeSeconds} />
          )}
        </div>
      </div>

      {expiredNotice && (
        <div className="mb-6 border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          Час вичерпано. Відповіді надсилаються автоматично.
        </div>
      )}

      {test.strictModeEnabled && (
        <div className="mb-6 border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Увімкнено строгий режим: вихід зі сторінки завершує сесію і надсилає поточні відповіді.
        </div>
      )}

      {error && (
        <div className="mb-6 border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <form onSubmit={(e) => handleSubmit(e)} className="flex flex-col gap-5">
        {displayedQuestions.map((question, index) => {
          const currentValue = answers[question.id] ?? (question.type === QUESTION_TYPES.MULTIPLE_CHOICE ? [] : "");

          return (
            <Card key={question.id} padding="none" className="section-card">
              <div className="section-card-body">
                <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <SectionLabel as="div" className="mb-1">
                      Питання {index + 1}
                    </SectionLabel>
                    <h2 className="text-xl font-medium tracking-[-0.02em] text-neutral-950">
                      {question.text}
                    </h2>
                    {question.description && (
                      <p className="mt-2 text-sm leading-6 text-neutral-500">
                        {question.description}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2 text-xs text-neutral-500">
                    <span className="border border-neutral-200 bg-neutral-50 px-2.5 py-1">
                      {question.points} балів
                    </span>
                    {!question.required && (
                      <span className="border border-neutral-200 bg-neutral-50 px-2.5 py-1">
                        Необов&apos;язкове
                      </span>
                    )}
                  </div>
                </div>

                {(question.type === QUESTION_TYPES.OPEN_ENDED ||
                  question.type === QUESTION_TYPES.SHORT_TEXT) && (
                  <>
                    {question.type === QUESTION_TYPES.OPEN_ENDED ? (
                      <Textarea
                        value={typeof currentValue === "string" ? currentValue : ""}
                        onChange={(e) => handleTextAnswerChange(question.id, e.target.value)}
                        onPaste={() => typing.onPaste(question.id)}
                        rows={6}
                        placeholder="Введіть розгорнуту відповідь"
                      />
                    ) : (
                      <Input
                        value={typeof currentValue === "string" ? currentValue : ""}
                        onChange={(e) => handleTextAnswerChange(question.id, e.target.value)}
                        onPaste={() => typing.onPaste(question.id)}
                        placeholder="Введіть коротку відповідь"
                      />
                    )}
                  </>
                )}

                {question.type === QUESTION_TYPES.SCALE && (
                  <ScaleInput
                    question={question}
                    value={typeof currentValue === "string" ? currentValue : ""}
                    onChange={(value) => updateAnswer(question.id, value)}
                  />
                )}

                {question.type === QUESTION_TYPES.SINGLE_CHOICE && (
                  <div className="grid gap-3">
                    {question.options?.map((option) => (
                      <label
                        key={option}
                        className="flex items-center gap-3 border border-neutral-200 bg-neutral-50 px-4 py-3 text-sm text-neutral-700"
                      >
                        <input
                          type="radio"
                          name={question.id}
                          value={option}
                          checked={currentValue === option}
                          onChange={() => updateAnswer(question.id, option)}
                          className="h-4 w-4 accent-neutral-950"
                        />
                        <span>{option}</span>
                      </label>
                    ))}
                  </div>
                )}

                {question.type === QUESTION_TYPES.MULTIPLE_CHOICE && (
                  <div className="grid gap-3">
                    {question.options?.map((option) => {
                      const selected = Array.isArray(currentValue) ? currentValue : [];
                      return (
                        <label
                          key={option}
                          className="flex items-center gap-3 border border-neutral-200 bg-neutral-50 px-4 py-3 text-sm text-neutral-700"
                        >
                          <input
                            type="checkbox"
                            checked={selected.includes(option)}
                            onChange={(e) =>
                              handleMultipleChoiceChange(question.id, option, e.target.checked)
                            }
                            className="h-4 w-4 accent-neutral-950"
                          />
                          <span>{option}</span>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>
            </Card>
          );
        })}

        <div className="flex justify-end border-t border-neutral-200 pt-6">
          <Button type="submit" variant="primary" disabled={isSubmitting}>
            {isSubmitting ? "Надсилання..." : "Надіслати відповіді"}
          </Button>
        </div>
      </form>
    </div>
  );
}
