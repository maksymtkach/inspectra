"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ApiClient } from "@/lib/api-client";
import {
  buildReviewSummary,
  BUILDER_DRAFT_STORAGE_KEY,
  cloneQuestion,
  createEmptyQuestion,
  formatSavedAt,
  normalizeRestoredQuestion,
  validateBuilderState,
  type BuilderDraftPayload,
  type QuestionDraft,
} from "@/components/tests-builder/shared";
import type { QuestionType } from "@core/types";
import { QUESTION_TYPES } from "@core/constants";
import {
  getScaleRange,
  isChoiceQuestionType,
  supportsCorrectAnswers,
} from "@core/utils";

export function useTestBuilder() {
  const router = useRouter();
  const sectionRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const dragQuestionIdRef = useRef<string | null>(null);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [questions, setQuestions] = useState<QuestionDraft[]>([
    createEmptyQuestion(),
  ]);
  const [shuffleQuestions, setShuffleQuestions] = useState(false);
  const [timeLimitEnabled, setTimeLimitEnabled] = useState(false);
  const [timeLimit, setTimeLimit] = useState(20);
  const [allowMultipleSubmissions, setAllowMultipleSubmissions] =
    useState(false);
  const [strictModeEnabled, setStrictModeEnabled] = useState(false);
  const [isPublic, setIsPublic] = useState(false);
  const [expandedQuestionId, setExpandedQuestionId] = useState<string | null>(
    questions[0].draftId
  );
  const [descriptionQuestionIds, setDescriptionQuestionIds] = useState<
    string[]
  >([]);
  const [advancedQuestionIds, setAdvancedQuestionIds] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [draftNotice, setDraftNotice] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [activeSectionId, setActiveSectionId] = useState("basic-info");
  const [dragOverQuestionId, setDragOverQuestionId] = useState<string | null>(
    null
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [pointsInputMap, setPointsInputMap] = useState<Record<string, string>>(
    {}
  );
  const [basicInfoCollapsed, setBasicInfoCollapsed] = useState(false);
  const [settingsCollapsed, setSettingsCollapsed] = useState(false);

  useEffect(() => {
    const rawDraft = window.localStorage.getItem(BUILDER_DRAFT_STORAGE_KEY);
    if (!rawDraft) {
      setExpandedQuestionId(questions[0].draftId);
      return;
    }

    try {
      const draft = JSON.parse(rawDraft) as Partial<BuilderDraftPayload>;
      const restoredQuestions =
        draft.questions && draft.questions.length > 0
          ? draft.questions.map((question) => normalizeRestoredQuestion(question))
          : [createEmptyQuestion()];

      setTitle(draft.title ?? "");
      setDescription(draft.description ?? "");
      setQuestions(restoredQuestions);
      setShuffleQuestions(draft.shuffleQuestions ?? false);
      setTimeLimitEnabled(draft.timeLimitEnabled ?? false);
      setTimeLimit(draft.timeLimit ?? 20);
      setAllowMultipleSubmissions(draft.allowMultipleSubmissions ?? false);
      setStrictModeEnabled(draft.strictModeEnabled ?? false);
      setIsPublic(draft.isPublic ?? false);
      setSavedAt(draft.savedAt ?? null);
      setDraftNotice("Чернетку відновлено з цього браузера");
      setDescriptionQuestionIds(
        restoredQuestions
          .filter((question) => question.description.trim())
          .map((question) => question.draftId)
      );

      const firstIncomplete = restoredQuestions.find(
        (question) => !question.text.trim()
      );
      setExpandedQuestionId(firstIncomplete ? firstIncomplete.draftId : null);
    } catch {
      window.localStorage.removeItem(BUILDER_DRAFT_STORAGE_KEY);
      setExpandedQuestionId(questions[0].draftId);
    }
  }, []);

  useEffect(() => {
    setDescriptionQuestionIds((current) => {
      const availableIds = new Set(questions.map((question) => question.draftId));
      return current.filter((draftId) => availableIds.has(draftId));
    });
    setAdvancedQuestionIds((current) => {
      const availableIds = new Set(questions.map((question) => question.draftId));
      return current.filter((draftId) => availableIds.has(draftId));
    });
    setPointsInputMap((current) => {
      const availableIds = new Set(questions.map((question) => question.draftId));
      return Object.fromEntries(
        Object.entries(current).filter(([id]) => availableIds.has(id))
      );
    });

    if (
      expandedQuestionId &&
      !questions.some((question) => question.draftId === expandedQuestionId)
    ) {
      setExpandedQuestionId(null);
    }
  }, [questions, expandedQuestionId]);

  useEffect(() => {
    const observers = Object.entries(sectionRefs.current).filter(([, node]) =>
      Boolean(node)
    );
    if (observers.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visibleEntry = entries
          .filter((entry) => entry.isIntersecting)
          .sort(
            (first, second) => second.intersectionRatio - first.intersectionRatio
          )[0];

        if (visibleEntry) {
          const sectionId = visibleEntry.target.getAttribute("data-section-id");
          if (sectionId) setActiveSectionId(sectionId);
        }
      },
      {
        rootMargin: "-20% 0px -60% 0px",
        threshold: [0.1, 0.35, 0.6],
      }
    );

    observers.forEach(([, node]) => {
      if (node) observer.observe(node);
    });

    return () => observer.disconnect();
  }, [questions, expandedQuestionId]);

  const reviewSummary = useMemo(() => buildReviewSummary(questions), [questions]);
  const formattedSavedAt = useMemo(() => formatSavedAt(savedAt), [savedAt]);

  function registerSection(sectionId: string) {
    return (node: HTMLDivElement | null) => {
      sectionRefs.current[sectionId] = node;
    };
  }

  function scrollToSection(sectionId: string) {
    const node = sectionRefs.current[sectionId];
    if (!node) return;
    setActiveSectionId(sectionId);
    node.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function setQuestion(
    index: number,
    updater: (question: QuestionDraft) => QuestionDraft
  ) {
    setQuestions((current) =>
      current.map((question, questionIndex) =>
        questionIndex === index ? updater(question) : question
      )
    );
  }

  function reorderQuestions(sourceId: string, targetId: string) {
    if (sourceId === targetId) return;

    setQuestions((current) => {
      const sourceIndex = current.findIndex(
        (question) => question.draftId === sourceId
      );
      const targetIndex = current.findIndex(
        (question) => question.draftId === targetId
      );
      if (sourceIndex < 0 || targetIndex < 0) return current;

      const nextQuestions = [...current];
      const [movedQuestion] = nextQuestions.splice(sourceIndex, 1);
      nextQuestions.splice(targetIndex, 0, movedQuestion);
      return nextQuestions;
    });
    setDraftNotice(null);
  }

  function addQuestion() {
    const nextQuestion = createEmptyQuestion();
    setQuestions((current) => [...current, nextQuestion]);
    setExpandedQuestionId(nextQuestion.draftId);
    setDraftNotice(null);
  }

  function duplicateQuestion(index: number) {
    const sourceQuestion = questions[index];
    const nextQuestion = cloneQuestion(sourceQuestion);

    setQuestions((current) => {
      const nextQuestions = [...current];
      nextQuestions.splice(index + 1, 0, nextQuestion);
      return nextQuestions;
    });
    setExpandedQuestionId(nextQuestion.draftId);
    if (nextQuestion.description.trim()) {
      setDescriptionQuestionIds((current) => [
        ...new Set([...current, nextQuestion.draftId]),
      ]);
    }
    setDraftNotice(null);
  }

  function removeQuestion(index: number) {
    setQuestions((current) =>
      current.filter((_, questionIndex) => questionIndex !== index)
    );
    setDraftNotice(null);
  }

  function moveQuestion(index: number, direction: "up" | "down") {
    setQuestions((current) => {
      const nextQuestions = [...current];
      const targetIndex = direction === "up" ? index - 1 : index + 1;
      [nextQuestions[index], nextQuestions[targetIndex]] = [
        nextQuestions[targetIndex],
        nextQuestions[index],
      ];
      return nextQuestions;
    });
    setDraftNotice(null);
  }

  function changeQuestionType(index: number, nextType: QuestionType) {
    setQuestion(index, (question) => ({
      ...question,
      type: nextType,
      correctAnswers: [],
      options: isChoiceQuestionType(nextType)
        ? question.options.length >= 2
          ? question.options
          : ["", ""]
        : [],
      scaleMax:
        nextType === QUESTION_TYPES.SCALE
          ? Math.max(question.scaleMax, question.scaleMin + 1)
          : question.scaleMax,
    }));
    setDraftNotice(null);
  }

  function addOption(index: number) {
    setQuestion(index, (question) => ({
      ...question,
      options: [...question.options, ""],
    }));
    setDraftNotice(null);
  }

  function updateOption(questionIndex: number, optionIndex: number, value: string) {
    setQuestion(questionIndex, (question) => {
      const nextOptions = [...question.options];
      const previousValue = nextOptions[optionIndex];
      nextOptions[optionIndex] = value;
      return {
        ...question,
        options: nextOptions,
        correctAnswers: question.correctAnswers.map((answer) =>
          answer === previousValue ? value : answer
        ),
      };
    });
    setDraftNotice(null);
  }

  function removeOption(questionIndex: number, optionIndex: number) {
    setQuestion(questionIndex, (question) => {
      const removed = question.options[optionIndex];
      return {
        ...question,
        options: question.options.filter(
          (_, currentOptionIndex) => currentOptionIndex !== optionIndex
        ),
        correctAnswers: question.correctAnswers.filter(
          (answer) => answer !== removed
        ),
      };
    });
    setDraftNotice(null);
  }

  function toggleCorrectAnswer(questionIndex: number, answer: string) {
    setQuestion(questionIndex, (question) => {
      if (
        question.type === QUESTION_TYPES.SINGLE_CHOICE ||
        question.type === QUESTION_TYPES.SCALE
      ) {
        return {
          ...question,
          correctAnswers:
            question.correctAnswers[0] === answer ? [] : [answer],
        };
      }

      const isSelected = question.correctAnswers.includes(answer);
      return {
        ...question,
        correctAnswers: isSelected
          ? question.correctAnswers.filter(
              (currentAnswer) => currentAnswer !== answer
            )
          : [...question.correctAnswers, answer],
      };
    });
    setDraftNotice(null);
  }

  function toggleQuestionExpansion(draftId: string) {
    setExpandedQuestionId((current) => (current === draftId ? null : draftId));
  }

  function toggleDescription(draftId: string) {
    setDescriptionQuestionIds((current) =>
      current.includes(draftId)
        ? current.filter((currentId) => currentId !== draftId)
        : [...current, draftId]
    );
  }

  function toggleAdvanced(draftId: string) {
    setAdvancedQuestionIds((current) =>
      current.includes(draftId)
        ? current.filter((currentId) => currentId !== draftId)
        : [...current, draftId]
    );
  }

  function handlePointsChange(draftId: string, raw: string) {
    setPointsInputMap((current) => ({ ...current, [draftId]: raw }));
  }

  function handlePointsBlur(questionIndex: number, draftId: string) {
    const raw = pointsInputMap[draftId];
    if (raw === undefined) return;
    const parsed = parseInt(raw, 10);
    const value = isNaN(parsed) || parsed < 0 ? 0 : parsed;
    setQuestion(questionIndex, (question) => ({ ...question, points: value }));
    setPointsInputMap((current) => {
      const next = { ...current };
      delete next[draftId];
      return next;
    });
  }

  function setQuestionText(questionIndex: number, value: string) {
    setQuestion(questionIndex, (question) => ({ ...question, text: value }));
  }

  function setQuestionDescription(questionIndex: number, value: string) {
    setQuestion(questionIndex, (question) => ({
      ...question,
      description: value,
    }));
  }

  function setQuestionRequired(questionIndex: number, required: boolean) {
    setQuestion(questionIndex, (question) => ({ ...question, required }));
  }

  function setScaleMin(questionIndex: number, value: string) {
    setQuestion(questionIndex, (question) => ({
      ...question,
      scaleMin: Number(value),
      correctAnswers: question.correctAnswers.filter((answer) =>
        getScaleRange({ options: [value, String(question.scaleMax)] })
          .map(String)
          .includes(answer)
      ),
    }));
  }

  function setScaleMax(questionIndex: number, value: string) {
    setQuestion(questionIndex, (question) => ({
      ...question,
      scaleMax: Number(value),
      correctAnswers: question.correctAnswers.filter((answer) =>
        getScaleRange({ options: [String(question.scaleMin), value] })
          .map(String)
          .includes(answer)
      ),
    }));
  }

  function saveDraft() {
    const payload: BuilderDraftPayload = {
      title,
      description,
      questions,
      shuffleQuestions,
      timeLimitEnabled,
      timeLimit,
      allowMultipleSubmissions,
      strictModeEnabled,
      isPublic,
      savedAt: new Date().toISOString(),
    };

    window.localStorage.setItem(
      BUILDER_DRAFT_STORAGE_KEY,
      JSON.stringify(payload)
    );
    setSavedAt(payload.savedAt);
    setDraftNotice("Чернетку збережено локально в цьому браузері");
  }

  function previewBuilder() {
    scrollToSection("questions");
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setIsSubmitting(true);

    try {
      validateBuilderState(title, questions);

      const createdTest = await ApiClient.tests.create({
        title: title.trim(),
        description: description.trim(),
        shuffleQuestions,
        timeLimit: timeLimitEnabled ? timeLimit : null,
        allowMultipleSubmissions,
        strictModeEnabled,
        isPublic,
        questions: questions.map((question, order) => ({
          text: question.text.trim(),
          type: question.type,
          options:
            question.type === QUESTION_TYPES.SCALE
              ? [String(question.scaleMin), String(question.scaleMax)]
              : isChoiceQuestionType(question.type)
                ? question.options.map((option) => option.trim()).filter(Boolean)
                : [],
          order,
          required: question.required,
          description: question.description.trim(),
          points: Math.max(0, Math.round(question.points)),
          correctAnswers: supportsCorrectAnswers(question.type)
            ? question.correctAnswers.map((answer) => answer.trim()).filter(Boolean)
            : [],
        })),
      });

      window.localStorage.removeItem(BUILDER_DRAFT_STORAGE_KEY);
      router.push(`/tests/${createdTest.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не вдалося створити тест");
    } finally {
      setIsSubmitting(false);
    }
  }

  return {
    activeSectionId,
    addOption,
    addQuestion,
    advancedQuestionIds,
    allowMultipleSubmissions,
    basicInfoCollapsed,
    changeQuestionType,
    description,
    descriptionQuestionIds,
    dragOverQuestionId,
    dragQuestionIdRef,
    draftNotice,
    duplicateQuestion,
    error,
    expandedQuestionId,
    formattedSavedAt,
    handlePointsBlur,
    handlePointsChange,
    handleSubmit,
    isPublic,
    isSubmitting,
    moveQuestion,
    pointsInputMap,
    previewBuilder,
    questions,
    registerSection,
    removeOption,
    removeQuestion,
    reorderQuestions,
    reviewSummary,
    saveDraft,
    scrollToSection,
    setAllowMultipleSubmissions,
    setBasicInfoCollapsed,
    setDescription,
    setDragOverQuestionId,
    setExpandedQuestionId,
    setIsPublic,
    setQuestionDescription,
    setQuestionRequired,
    setQuestionText,
    setScaleMax,
    setScaleMin,
    setSettingsCollapsed,
    setShuffleQuestions,
    setStrictModeEnabled,
    setTimeLimit,
    setTimeLimitEnabled,
    setTitle,
    settingsCollapsed,
    shuffleQuestions,
    strictModeEnabled,
    timeLimit,
    timeLimitEnabled,
    title,
    toggleAdvanced,
    toggleCorrectAnswer,
    toggleDescription,
    toggleQuestionExpansion,
    updateOption,
  };
}
