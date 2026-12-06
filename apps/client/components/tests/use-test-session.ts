"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ApiClient } from "@/lib/api-client";
import { isAuthenticated, getAuthToken } from "@/lib/auth-token";
import { SESSION_STORAGE_KEYS } from "@/lib/constants";
import { useTypingTracker } from "@/hooks/use-typing-tracker";
import { getRequiredPublicEnv } from "@/lib/env";
import {
  buildInitialAnswers,
  shuffleArray,
  type AnswerMap,
} from "@/components/tests/shared";
import type {
  AnswerValue,
  Question,
  SubmissionCompletionReason,
  Test,
  TestSubmission,
} from "@core/types";
import { COMPLETION_REASON, QUESTION_TYPES } from "@core/constants";
import { isAnswerEmpty } from "@core/utils";

const BACKEND_URL = getRequiredPublicEnv("NEXT_PUBLIC_BACKEND_URL");

export function useTestSession(testId: string) {
  const router = useRouter();
  const typing = useTypingTracker();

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
  const [authed, setAuthed] = useState(false);
  const [started, setStarted] = useState(false);

  const autoSubmitFiredRef = useRef(false);
  const isSubmittingRef = useRef(false);
  const sessionClosedRef = useRef(false);
  const answersRef = useRef<AnswerMap>({});
  const displayedQuestionsRef = useRef<Question[]>([]);
  const testRef = useRef<Test | null>(null);
  const sessionStartedAtRef = useRef<string | null>(null);
  const submissionRef = useRef<TestSubmission | null>(null);
  const finalizeRef = useRef<() => void>(() => {});

  const totalTimeSeconds = useMemo(
    () => (test?.timeLimit ? test.timeLimit * 60 : null),
    [test?.timeLimit]
  );

  useEffect(() => {
    if (!isAuthenticated()) {
      router.replace(`/auth/login?redirect=/tests/${testId}`);
    } else {
      setAuthed(true);
    }
  }, [router, testId]);

  useEffect(() => {
    let isMounted = true;

    Promise.all([
      ApiClient.tests.getById(testId),
      ApiClient.tests.getMySubmissionForTest(testId).catch(() => null),
    ])
      .then(([loadedTest, existingSubmission]) => {
        if (!isMounted) return;

        if (existingSubmission && !loadedTest.allowMultipleSubmissions) {
          setTest(loadedTest);
          setSubmission(existingSubmission);
          return;
        }

        const orderedQuestions = (() => {
          if (!loadedTest.shuffleQuestions) return loadedTest.questions;

          const storedOrder = window.sessionStorage.getItem(
            SESSION_STORAGE_KEYS.testOrder(testId)
          );
          if (!storedOrder) {
            const shuffled = shuffleArray(loadedTest.questions);
            window.sessionStorage.setItem(
              SESSION_STORAGE_KEYS.testOrder(testId),
              JSON.stringify(shuffled.map((question) => question.id))
            );
            return shuffled;
          }

          const orderedIds = JSON.parse(storedOrder) as string[];
          const byId = new Map(
            loadedTest.questions.map((question) => [question.id, question])
          );
          return orderedIds
            .map((id) => byId.get(id))
            .filter((question): question is Question => Boolean(question));
        })();

        const fallbackAnswers = buildInitialAnswers(orderedQuestions);
        const storedAnswersRaw = window.sessionStorage.getItem(
          SESSION_STORAGE_KEYS.testAnswers(testId)
        );
        const storedAnswers = storedAnswersRaw
          ? (JSON.parse(storedAnswersRaw) as AnswerMap)
          : {};
        const mergedAnswers = orderedQuestions.reduce<AnswerMap>((acc, question) => {
          acc[question.id] =
            storedAnswers[question.id] !== undefined
              ? storedAnswers[question.id]
              : fallbackAnswers[question.id];
          return acc;
        }, {});

        const storedSession = window.sessionStorage.getItem(
          SESSION_STORAGE_KEYS.testSession(testId)
        );
        if (storedSession) {
          setSessionStartedAt(storedSession);
          setStarted(true);
        }

        setTest(loadedTest);
        setDisplayedQuestions(orderedQuestions);
        setAnswers(mergedAnswers);
      })
      .catch((err) =>
        setError(
          err instanceof Error ? err.message : "Не вдалося завантажити тест"
        )
      )
      .finally(() => setIsLoading(false));

    return () => {
      isMounted = false;
    };
  }, [testId]);

  useEffect(() => {
    if (!displayedQuestions.length) return;
    answersRef.current = answers;
    displayedQuestionsRef.current = displayedQuestions;
    testRef.current = test;
    window.sessionStorage.setItem(
      SESSION_STORAGE_KEYS.testAnswers(testId),
      JSON.stringify(answers)
    );
  }, [answers, displayedQuestions, test, testId]);

  useEffect(() => {
    displayedQuestionsRef.current = displayedQuestions;
  }, [displayedQuestions]);

  useEffect(() => {
    testRef.current = test;
  }, [test]);

  useEffect(() => {
    sessionStartedAtRef.current = sessionStartedAt;
  }, [sessionStartedAt]);

  useEffect(() => {
    submissionRef.current = submission;
  }, [submission]);

  useEffect(() => {
    if (!totalTimeSeconds || !sessionStartedAt || submission) {
      setRemainingSeconds(totalTimeSeconds);
      return;
    }

    const startedAt = sessionStartedAt;
    const totalSeconds = totalTimeSeconds;

    function tick() {
      const deadline = new Date(startedAt).getTime() + totalSeconds * 1000;
      const next = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setRemainingSeconds(next);

      if (
        next === 0 &&
        !autoSubmitFiredRef.current &&
        !isSubmittingRef.current
      ) {
        autoSubmitFiredRef.current = true;
        setExpiredNotice(true);
      }
    }

    tick();
    const interval = window.setInterval(tick, 1000);
    return () => window.clearInterval(interval);
  }, [sessionStartedAt, submission, totalTimeSeconds]);

  useEffect(() => {
    if (!expiredNotice || !test || submission) return;
    void handleSubmit(undefined, COMPLETION_REASON.TIME_EXPIRED);
  }, [expiredNotice, submission, test]);

  useEffect(() => {
    if (!test?.strictModeEnabled) return;

    function onVisibilityChange() {
      if (document.hidden) finalizeRef.current();
    }

    function onPageHide() {
      finalizeRef.current();
    }

    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("pagehide", onPageHide);
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("pagehide", onPageHide);
    };
  }, [test?.strictModeEnabled]);

  useEffect(() => {
    return () => {
      finalizeRef.current();
    };
  }, []);

  function clearSession() {
    window.sessionStorage.removeItem(SESSION_STORAGE_KEYS.testSession(testId));
    window.sessionStorage.removeItem(SESSION_STORAGE_KEYS.testAnswers(testId));
    window.sessionStorage.removeItem(SESSION_STORAGE_KEYS.testOrder(testId));
  }

  function handleStart() {
    const now = new Date().toISOString();
    window.sessionStorage.setItem(SESSION_STORAGE_KEYS.testSession(testId), now);
    setSessionStartedAt(now);
    setStarted(true);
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
        value:
          answersRef.current[question.id] ??
          (question.type === QUESTION_TYPES.MULTIPLE_CHOICE ? [] : ""),
        typingHistory:
          question.type === QUESTION_TYPES.OPEN_ENDED ||
          question.type === QUESTION_TYPES.SHORT_TEXT
            ? typing.getHistory(question.id)
            : undefined,
      })),
    };
  }

  function updateAnswer(questionId: string, value: AnswerValue) {
    setAnswers((current) => ({ ...current, [questionId]: value }));
  }

  function handleTextAnswerChange(questionId: string, value: string) {
    typing.onInput(questionId, value);
    updateAnswer(questionId, value);
  }

  function handleMultipleChoiceChange(
    questionId: string,
    option: string,
    checked: boolean
  ) {
    const current = Array.isArray(answers[questionId])
      ? [...answers[questionId]]
      : [];
    const next = checked
      ? Array.from(new Set([...current, option]))
      : current.filter((answer) => answer !== option);
    updateAnswer(questionId, next);
  }

  function validateRequiredAnswers() {
    const missing = displayedQuestions.find(
      (question) => question.required && isAnswerEmpty(answers[question.id] ?? "")
    );
    if (missing) {
      throw new Error(`Заповніть обов'язкове питання: "${missing.text}"`);
    }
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
      if (completionReason === COMPLETION_REASON.MANUAL) {
        validateRequiredAnswers();
      }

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
      setError(
        err instanceof Error ? err.message : "Не вдалося надіслати відповіді"
      );
      autoSubmitFiredRef.current = false;
      if (completionReason === COMPLETION_REASON.TIME_EXPIRED) {
        setExpiredNotice(false);
      }
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  }

  finalizeRef.current = () => {
    if (
      !testRef.current?.strictModeEnabled ||
      !sessionStartedAtRef.current ||
      submissionRef.current ||
      sessionClosedRef.current ||
      isSubmittingRef.current
    ) {
      return;
    }

    sessionClosedRef.current = true;
    clearSession();
    setStrictExited(true);

    const token = getAuthToken();
    const payload = {
      testId,
      startedAt: sessionStartedAtRef.current,
      completionReason: COMPLETION_REASON.STRICT_EXIT,
      answers: displayedQuestionsRef.current.map((question) => ({
        questionId: question.id,
        value:
          answersRef.current[question.id] ??
          (question.type === QUESTION_TYPES.MULTIPLE_CHOICE ? [] : ""),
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

  return {
    answers,
    authed,
    displayedQuestions,
    error,
    expiredNotice,
    handleMultipleChoiceChange,
    handleStart,
    handleSubmit,
    handleTextAnswerChange,
    isLoading,
    isSubmitting,
    remainingSeconds,
    started,
    strictExited,
    submission,
    test,
    totalTimeSeconds,
    typing,
    updateAnswer,
  };
}
