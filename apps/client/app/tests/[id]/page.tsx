"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { isAuthenticated, getAuthToken, getUserId } from "@/lib/auth-token";
import { ApiClient } from "@/lib/api-client";
import { SESSION_STORAGE_KEYS } from "@/lib/constants";
import { useTypingTracker } from "@/hooks/use-typing-tracker";
import { Button, Card, Input, SectionLabel, Textarea, Breadcrumbs } from "@/components/ui";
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
              className={`flex h-11 w-11 items-center justify-center rounded-xl border text-sm font-medium transition-all duration-150 ${
                isActive
                  ? "border-teal-600 bg-teal-600 text-white shadow-sm"
                  : "border-slate-200 bg-white text-slate-700 hover:border-teal-400 hover:text-teal-700"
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
      className={`rounded-xl border px-4 py-3 ${
        isLow
          ? "border-red-200 bg-red-50 text-red-700"
          : "border-slate-200 bg-white text-slate-700"
      }`}
    >
      <SectionLabel as="div" className={isLow ? "text-red-500" : ""}>
        Таймер тесту
      </SectionLabel>
      <p className="mt-2 font-mono text-2xl tracking-[-0.03em]">
        {formatDuration(remainingSeconds)}
      </p>
      <p className="mt-1 text-xs text-slate-400">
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
  const router = useRouter();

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
  const [strictExited, setStrictExited] = useState(false);

  const typing = useTypingTracker();
  const autoSubmitFiredRef = useRef(false);
  const isSubmittingRef = useRef(false);
  const sessionClosedRef = useRef(false);
  const answersRef = useRef<AnswerMap>({});
  const displayedQuestionsRef = useRef<Question[]>([]);
  const testRef = useRef<Test | null>(null);
  const sessionStartedAtRef = useRef<string | null>(null);
  const submissionRef = useRef<TestSubmission | null>(null);
  const handleSubmitRef = useRef<(event?: FormEvent, reason?: SubmissionCompletionReason) => Promise<void>>(async () => {});
  const finalizeRef = useRef<() => void>(() => {});

  const totalTimeSeconds = useMemo(
    () => (test?.timeLimit ? test.timeLimit * 60 : null),
    [test?.timeLimit]
  );

  const [authed, setAuthed] = useState(false);
  const [started, setStarted] = useState(false);

  useEffect(() => {
    if (!isAuthenticated()) {
      router.replace(`/auth/login?redirect=/tests/${testId}`);
    } else {
      setAuthed(true);
    }
  }, [router, testId]);

  // Load test and restore session (but don't start timer — wait for handleStart)
  useEffect(() => {
    let isMounted = true;

    Promise.all([
      ApiClient.tests.getById(testId),
      ApiClient.tests.getMySubmissionForTest(testId).catch(() => null),
    ]).then(([loadedTest, existingSubmission]) => {
        if (!isMounted) return;

        // Already submitted and test only allows one attempt — show result directly
        if (existingSubmission && !loadedTest.allowMultipleSubmissions) {
          setTest(loadedTest);
          setSubmission(existingSubmission);
          return;
        }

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

        // Restore in-progress session if exists (e.g. page refresh mid-test)
        const storedSession = window.sessionStorage.getItem(SESSION_STORAGE_KEYS.testSession(testId));
        if (storedSession) {
          setSessionStartedAt(storedSession);
          setStarted(true);
        }

        setTest(loadedTest);
        setDisplayedQuestions(orderedQuestions);
        setAnswers(mergedAnswers);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Не вдалося завантажити тест"))
      .finally(() => setIsLoading(false));

    return () => { isMounted = false; };
  }, [testId]);

  function handleStart() {
    const now = new Date().toISOString();
    window.sessionStorage.setItem(SESSION_STORAGE_KEYS.testSession(testId), now);
    setSessionStartedAt(now);
    setStarted(true);
  }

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
  useEffect(() => { sessionStartedAtRef.current = sessionStartedAt; }, [sessionStartedAt]);
  useEffect(() => { submissionRef.current = submission; }, [submission]);

  // ---------------------------------------------------------------------------
  // Submission helpers
  // ---------------------------------------------------------------------------

  function clearSession() {
    window.sessionStorage.removeItem(SESSION_STORAGE_KEYS.testSession(testId));
    window.sessionStorage.removeItem(SESSION_STORAGE_KEYS.testAnswers(testId));
    window.sessionStorage.removeItem(SESSION_STORAGE_KEYS.testOrder(testId));
  }

  function buildSubmissionPayload(completionReason: SubmissionCompletionReason) {
    const startedAt = sessionStartedAtRef.current ?? sessionStartedAt;
    if (!startedAt) return null;
    return {
      testId,
      startedAt,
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

  // Always-fresh refs — updated every render so event handlers never have stale closures
  handleSubmitRef.current = handleSubmit;
  finalizeRef.current = () => {
    if (
      !testRef.current?.strictModeEnabled ||
      !sessionStartedAtRef.current ||
      submissionRef.current ||
      sessionClosedRef.current ||
      isSubmittingRef.current
    ) return;

    sessionClosedRef.current = true;
    clearSession();
    setStrictExited(true);

    const token = getAuthToken();
    const payload = {
      testId,
      startedAt: sessionStartedAtRef.current,
      completionReason: COMPLETION_REASON.STRICT_EXIT,
      answers: displayedQuestionsRef.current.map((q) => ({
        questionId: q.id,
        value: answersRef.current[q.id] ?? (q.type === QUESTION_TYPES.MULTIPLE_CHOICE ? [] : ""),
      })),
    };

    fetch(`${BACKEND_URL}/tests/${testId}/submit`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(payload),
      keepalive: true,
    }).catch(() => {});
  };

  // Strict mode event listeners — deps only on strictModeEnabled, all state read via refs
  useEffect(() => {
    if (!test?.strictModeEnabled) return;

    function onVisibilityChange() {
      if (document.hidden) finalizeRef.current();
    }
    function onPageHide() { finalizeRef.current(); }

    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("pagehide", onPageHide);
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("pagehide", onPageHide);
    };
  }, [test?.strictModeEnabled]);

  // Unmount cleanup — catches in-app navigation (Next.js client-side routing unmounts the page)
  useEffect(() => {
    return () => { finalizeRef.current(); };
  }, []);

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

  if (!authed) return null;

  if (isLoading) {
    return <div className="page-shell text-sm text-neutral-400">Завантаження тесту...</div>;
  }

  if (!test) {
    return <div className="page-shell text-sm text-red-500">{error || "Тест не знайдено"}</div>;
  }

  // Owner preview — read-only, no taking flow
  if (test.ownerId === getUserId()) {
    const totalPoints = test.questions.reduce((sum, q) => sum + q.points, 0);
    return (
      <div className="page-shell">
        <Breadcrumbs className="mb-5" items={[{ label: "Тести", href: "/tests" }, { label: test.title }]} />
        <div className="page-heading flex items-start justify-between gap-4">
          <div>
            <SectionLabel as="div" className="mb-1">Перегляд тесту</SectionLabel>
            <h1 className="page-title">{test.title}</h1>
            {test.description && <p className="page-intro">{test.description}</p>}
            <div className="mt-3 flex flex-wrap gap-2 text-xs text-slate-500">
              <span className="rounded-full border border-slate-200 bg-white px-2.5 py-1">{test.questions.length} питань</span>
              <span className="rounded-full border border-slate-200 bg-white px-2.5 py-1">До {totalPoints} балів</span>
              {test.timeLimit && <span className="rounded-full border border-slate-200 bg-white px-2.5 py-1">Ліміт {test.timeLimit} хв</span>}
              {test.strictModeEnabled && <span className="rounded-full border border-red-200 bg-red-50 px-2.5 py-1 text-red-700">Контроль вкладок</span>}
              {test.isPublic
                ? <span className="rounded-full border border-teal-200 bg-teal-50 px-2.5 py-1 text-teal-700">Публічний</span>
                : <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-slate-400">Приватний</span>}
            </div>
          </div>
          <div className="flex gap-2 shrink-0">
            <Link href={`/tests/${testId}/edit`}><Button variant="outline" size="sm">Редагувати</Button></Link>
            <Link href={`/tests/${testId}/results`}><Button variant="outline" size="sm">Здачі</Button></Link>
          </div>
        </div>

        <div className="flex flex-col gap-4">
          {test.questions.map((question, index) => (
            <Card key={question.id} padding="none" className="section-card">
              <div className="section-card-body">
                <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <SectionLabel as="div" className="mb-1">Питання {index + 1}</SectionLabel>
                    <h2 className="text-xl font-medium tracking-[-0.02em] text-neutral-950">{question.text}</h2>
                    {question.description && <p className="mt-2 text-sm leading-6 text-neutral-500">{question.description}</p>}
                  </div>
                  <div className="flex flex-wrap gap-2 text-xs text-slate-500">
                    <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1">{question.points} балів</span>
                    {!question.required && <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1">Необов&apos;язкове</span>}
                  </div>
                </div>

                {(question.type === "open-ended" || question.type === "short-text") && (
                  <div className={`rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-400 ${question.type === "open-ended" ? "min-h-[96px]" : ""}`}>
                    {question.type === "open-ended" ? "Розгорнута відповідь студента" : "Коротка відповідь студента"}
                  </div>
                )}

                {question.type === "scale" && (
                  <p className="text-sm text-slate-400">Шкала від {question.options?.[0]} до {question.options?.[1]}</p>
                )}

                {(question.type === "single-choice" || question.type === "multiple-choice") && question.options && (
                  <div className="grid gap-2">
                    {question.options.map((option) => {
                      const isCorrect = question.correctAnswers?.includes(option);
                      return (
                        <div key={option} className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-sm ${isCorrect ? "border-teal-200 bg-teal-50 text-teal-900" : "border-slate-200 bg-slate-50 text-slate-600"}`}>
                          <span className={`h-4 w-4 shrink-0 rounded-${question.type === "single-choice" ? "full" : "sm"} border ${isCorrect ? "border-teal-400 bg-teal-400" : "border-slate-300 bg-white"}`} />
                          <span>{option}</span>
                          {isCorrect && <span className="ml-auto text-xs text-teal-600">правильна</span>}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  if (strictExited) {
    return (
      <div className="page-shell">
        <Breadcrumbs className="mb-5" items={[{ label: "Тести", href: "/tests" }, { label: test.title }]} />
        <div className="max-w-md mx-auto pt-12 text-center flex flex-col items-center gap-4">
          <div className="w-12 h-12 rounded-full bg-red-100 flex items-center justify-center">
            <span className="text-red-600 text-xl">!</span>
          </div>
          <h1 className="text-xl font-semibold tracking-[-0.02em] text-neutral-950">Сесію завершено</h1>
          <p className="text-sm text-neutral-500 leading-6">
            Ви перейшли на іншу вкладку під час проходження тесту з контролем вкладок.
            Відповіді надіслано автоматично.
          </p>
        </div>
      </div>
    );
  }

  if (submission) {
    return (
      <div className="page-shell">
        <Breadcrumbs className="mb-5" items={[{ label: "Тести", href: "/tests" }, { label: test.title }]} />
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
                  <div className="mt-4 flex flex-wrap gap-2 text-sm">
                    <span className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-slate-700">
                      Балів: {answer.awardedPoints ?? 0}
                    </span>
                    {answer.isCorrect !== undefined && (
                      <span
                        className={`rounded-xl border px-3 py-2 ${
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

  // Lobby — show before student starts
  if (!started) {
    const totalPoints = test.questions.reduce((sum, q) => sum + q.points, 0);
    return (
      <div className="page-shell">
        <Breadcrumbs className="mb-5" items={[{ label: "Тести", href: "/tests" }, { label: test.title }]} />
        <div className="max-w-xl mx-auto pt-8">
          <SectionLabel as="div" className="mb-2">
            {test.ownerName ? `Тест від ${test.ownerName}` : "Проходження тесту"}
          </SectionLabel>
          <h1 className="text-2xl font-semibold tracking-[-0.02em] text-neutral-950 mb-3">{test.title}</h1>
          {test.description && (
            <p className="text-sm text-neutral-500 leading-6 mb-6">{test.description}</p>
          )}

          <div className="flex flex-wrap gap-2 mb-8 text-xs text-slate-600">
            <span className="rounded-full border border-slate-200 bg-white px-3 py-1.5">
              {test.questions.length} питань
            </span>
            <span className="rounded-full border border-slate-200 bg-white px-3 py-1.5">
              До {totalPoints} балів
            </span>
            {test.timeLimit && (
              <span className="rounded-full border border-amber-200 bg-amber-50 px-3 py-1.5 text-amber-700">
                Ліміт {test.timeLimit} хв
              </span>
            )}
            {test.strictModeEnabled && (
              <span className="rounded-full border border-red-200 bg-red-50 px-3 py-1.5 text-red-700">
                Контроль вкладок
              </span>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 px-5 py-4 mb-8 text-sm text-slate-600 leading-6">
            {test.timeLimit && (
              <p>Таймер почне відраховувати час після натискання кнопки нижче.</p>
            )}
            {test.strictModeEnabled && (
              <p className="mt-1 text-amber-700">Увага: перехід на іншу вкладку або закриття сторінки завершить сесію і надішле поточні відповіді.</p>
            )}
            {!test.timeLimit && !test.strictModeEnabled && (
              <p>Відповідайте у зручному темпі. Відповіді зберігаються при оновленні сторінки.</p>
            )}
          </div>

          <Button variant="primary" onClick={handleStart}>
            Розпочати тест
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="page-shell">
      <Breadcrumbs className="mb-5" items={[{ label: "Тести", href: "/tests" }, { label: test.title }]} />
      <div className="page-heading">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_260px] lg:items-start">
          <div>
            <SectionLabel as="div" className="mb-1">
              {test.ownerName ? `Тест від ${test.ownerName}` : "Проходження тесту"}
            </SectionLabel>
            <h1 className="page-title">{test.title}</h1>
            {test.description && <p className="page-intro">{test.description}</p>}

            <div className="mt-4 flex flex-wrap gap-2 text-xs text-slate-500">
              <span className="rounded-full border border-slate-200 bg-white px-2.5 py-1">
                {displayedQuestions.length} питань
              </span>
              <span className="rounded-full border border-slate-200 bg-white px-2.5 py-1">
                До {test.questions.reduce((sum, q) => sum + q.points, 0)} балів
              </span>
              {test.timeLimit && (
                <span className="rounded-full border border-slate-200 bg-white px-2.5 py-1">
                  Ліміт {test.timeLimit} хв
                </span>
              )}
              {test.strictModeEnabled && (
                <span className="rounded-full border border-red-200 bg-red-50 px-2.5 py-1 text-red-700">
                  Контроль вкладок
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
        <div className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          Час вичерпано. Відповіді надсилаються автоматично.
        </div>
      )}

      {test.strictModeEnabled && (
        <div className="mb-6 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Увімкнено контроль вкладок: перехід на іншу сторінку завершує сесію і надсилає поточні відповіді.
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

                  <div className="flex flex-wrap gap-2 text-xs text-slate-500">
                    <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1">
                      {question.points} балів
                    </span>
                    {!question.required && (
                      <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1">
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
                  <div className="grid gap-2">
                    {question.options?.map((option) => (
                      <label
                        key={option}
                        className={`flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 text-sm transition-all duration-150 ${
                          currentValue === option
                            ? "border-teal-300 bg-teal-50 text-teal-900"
                            : "border-slate-200 bg-slate-50 text-slate-700 hover:border-teal-200 hover:bg-teal-50/50"
                        }`}
                      >
                        <input
                          type="radio"
                          name={question.id}
                          value={option}
                          checked={currentValue === option}
                          onChange={() => updateAnswer(question.id, option)}
                          className="h-4 w-4 accent-teal-600"
                        />
                        <span>{option}</span>
                      </label>
                    ))}
                  </div>
                )}

                {question.type === QUESTION_TYPES.MULTIPLE_CHOICE && (
                  <div className="grid gap-2">
                    {question.options?.map((option) => {
                      const selected = Array.isArray(currentValue) ? currentValue : [];
                      const isChecked = selected.includes(option);
                      return (
                        <label
                          key={option}
                          className={`flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 text-sm transition-all duration-150 ${
                            isChecked
                              ? "border-teal-300 bg-teal-50 text-teal-900"
                              : "border-slate-200 bg-slate-50 text-slate-700 hover:border-teal-200 hover:bg-teal-50/50"
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={(e) =>
                              handleMultipleChoiceChange(question.id, option, e.target.checked)
                            }
                            className="h-4 w-4 accent-teal-600"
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

        <div className="flex flex-col gap-3 border-t border-neutral-200 pt-6">
          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {error}
            </div>
          )}
          <div className="flex justify-end">
            <Button type="submit" variant="primary" disabled={isSubmitting}>
              {isSubmitting ? "Надсилання..." : "Надіслати відповіді"}
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
}
