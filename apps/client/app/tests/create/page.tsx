"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  AlignLeft,
  Asterisk,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CircleDot,
  Copy,
  Eye,
  GripVertical,
  Info,
  ListChecks,
  Pencil,
  Plus,
  Settings2,
  SlidersHorizontal,
  Trash2,
  X,
} from "lucide-react";
import { ApiClient } from "@/lib/api-client";
import { Button, Card, Input, Select, Textarea, Breadcrumbs } from "@/components/ui";
import type { QuestionType } from "@core/types";
import { QUESTION_TYPES } from "@core/constants";
import { getScaleRange, isChoiceQuestionType, supportsCorrectAnswers } from "@core/utils";

const BUILDER_DRAFT_STORAGE_KEY = "inspectra:test-builder:draft";
const QUESTION_TYPE_ORDER: QuestionType[] = [
  QUESTION_TYPES.SINGLE_CHOICE,
  QUESTION_TYPES.MULTIPLE_CHOICE,
  QUESTION_TYPES.OPEN_ENDED,
  QUESTION_TYPES.SHORT_TEXT,
  QUESTION_TYPES.SCALE,
];

const UNDERLINE_INPUT_CLASS =
  "border-0 border-b border-neutral-300 bg-transparent px-0 py-2 text-sm text-neutral-950 " +
  "placeholder:text-neutral-400 focus:border-teal-500 focus-visible:ring-0";

const UNDERLINE_TEXTAREA_CLASS =
  "min-h-[72px] border-0 border-b border-neutral-300 bg-transparent px-0 py-2 text-sm text-neutral-950 " +
  "placeholder:text-neutral-400 focus:border-teal-500 focus-visible:ring-0 resize-y";

interface QuestionDraft {
  draftId: string;
  text: string;
  type: QuestionType;
  options: string[];
  required: boolean;
  description: string;
  points: number;
  correctAnswers: string[];
  scaleMin: number;
  scaleMax: number;
}

interface BuilderDraftPayload {
  title: string;
  description: string;
  questions: QuestionDraft[];
  shuffleQuestions: boolean;
  timeLimitEnabled: boolean;
  timeLimit: number;
  allowMultipleSubmissions: boolean;
  strictModeEnabled: boolean;
  isPublic: boolean;
  savedAt: string;
}

function createDraftId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `draft-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function createEmptyQuestion(overrides: Partial<Omit<QuestionDraft, "draftId">> = {}): QuestionDraft {
  return {
    draftId: createDraftId(),
    text: "",
    type: QUESTION_TYPES.SINGLE_CHOICE,
    options: ["", ""],
    required: true,
    description: "",
    points: 1,
    correctAnswers: [],
    scaleMin: 1,
    scaleMax: 5,
    ...overrides,
  };
}

function cloneQuestion(question: QuestionDraft): QuestionDraft {
  return {
    ...question,
    draftId: createDraftId(),
    options: [...question.options],
    correctAnswers: [...question.correctAnswers],
  };
}

function normalizeRestoredQuestion(question: Partial<QuestionDraft> | undefined): QuestionDraft {
  const nextType = question?.type ?? QUESTION_TYPES.SINGLE_CHOICE;
  const nextOptions =
    question?.options && question.options.length > 0
      ? [...question.options]
      : isChoiceQuestionType(nextType)
      ? ["", ""]
      : [];

  return createEmptyQuestion({
    text: question?.text ?? "",
    type: nextType,
    options: isChoiceQuestionType(nextType) ? (nextOptions.length >= 2 ? nextOptions : ["", ""]) : nextOptions,
    required: question?.required ?? true,
    description: question?.description ?? "",
    points: question?.points ?? 1,
    correctAnswers: question?.correctAnswers ? [...question.correctAnswers] : [],
    scaleMin: question?.scaleMin ?? 1,
    scaleMax: question?.scaleMax ?? 5,
  });
}

function getQuestionOptions(question: QuestionDraft): string[] {
  if (question.type === QUESTION_TYPES.SCALE) {
    return getScaleRange({
      options: [String(question.scaleMin), String(question.scaleMax)],
    }).map(String);
  }
  return question.options;
}

function getQuestionPreview(question: QuestionDraft): string {
  const text = question.text.trim();
  if (text) return text;

  if (question.type === QUESTION_TYPES.SCALE) {
    return `Шкала ${question.scaleMin}-${question.scaleMax}`;
  }

  return "Без тексту питання";
}


function formatSavedAt(savedAt: string | null): string | null {
  if (!savedAt) return null;
  return new Intl.DateTimeFormat("uk-UA", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(savedAt));
}

function validateBuilderState(title: string, questions: QuestionDraft[]) {
  if (!title.trim()) throw new Error("Вкажіть назву тесту");
  if (questions.length === 0) throw new Error("Додайте хоча б одне питання");

  questions.forEach((question, index) => {
    const questionNumber = index + 1;

    if (!question.text.trim()) {
      throw new Error(`Питання ${questionNumber}: заповніть текст питання`);
    }

    if (isChoiceQuestionType(question.type)) {
      const trimmed = question.options.map((option) => option.trim()).filter(Boolean);
      if (trimmed.length < 2) {
        throw new Error(`Питання ${questionNumber}: додайте щонайменше два варіанти відповіді`);
      }
      if (new Set(trimmed).size !== trimmed.length) {
        throw new Error(`Питання ${questionNumber}: варіанти відповіді мають бути унікальними`);
      }
      if (question.type === QUESTION_TYPES.SINGLE_CHOICE && question.correctAnswers.length > 1) {
        throw new Error(`Питання ${questionNumber}: для single choice можна вибрати лише одну правильну відповідь`);
      }
    }

    if (question.type === QUESTION_TYPES.SCALE && question.scaleMax <= question.scaleMin) {
      throw new Error(`Питання ${questionNumber}: максимальне значення шкали має бути більшим за мінімальне`);
    }
  });
}

function getQuestionTypeMeta(type: QuestionType) {
  if (type === QUESTION_TYPES.SINGLE_CHOICE) {
    return { label: "Один варіант", Icon: CircleDot };
  }
  if (type === QUESTION_TYPES.MULTIPLE_CHOICE) {
    return { label: "Кілька варіантів", Icon: ListChecks };
  }
  if (type === QUESTION_TYPES.SCALE) {
    return { label: "Шкала", Icon: SlidersHorizontal };
  }
  return { label: type === QUESTION_TYPES.SHORT_TEXT ? "Короткий текст" : "Текст", Icon: AlignLeft };
}

function getQuestionValidation(question: QuestionDraft) {
  if (!question.text.trim()) {
    return { complete: false, message: "Немає тексту питання" };
  }

  if (isChoiceQuestionType(question.type)) {
    const filledOptions = question.options.map((option) => option.trim()).filter(Boolean);
    if (filledOptions.length < 2) {
      return { complete: false, message: "Потрібно щонайменше два варіанти" };
    }
    if (supportsCorrectAnswers(question.type) && question.correctAnswers.length === 0) {
      return { complete: false, message: "Не вибрано правильну відповідь" };
    }
  }

  if (question.type === QUESTION_TYPES.SCALE) {
    if (question.scaleMax <= question.scaleMin) {
      return { complete: false, message: "Некоректний діапазон шкали" };
    }
    if (question.correctAnswers.length === 0) {
      return { complete: false, message: "Не вибрано правильне значення" };
    }
  }

  return { complete: true, message: "Питання заповнено" };
}

export default function CreateTestPage() {
  const router = useRouter();

  const sectionRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const dragQuestionIdRef = useRef<string | null>(null);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [questions, setQuestions] = useState<QuestionDraft[]>([createEmptyQuestion()]);
  const [shuffleQuestions, setShuffleQuestions] = useState(false);
  const [timeLimitEnabled, setTimeLimitEnabled] = useState(false);
  const [timeLimit, setTimeLimit] = useState(20);
  const [allowMultipleSubmissions, setAllowMultipleSubmissions] = useState(false);
  const [strictModeEnabled, setStrictModeEnabled] = useState(false);
  const [isPublic, setIsPublic] = useState(false);
  const [expandedQuestionId, setExpandedQuestionId] = useState<string | null>(questions[0].draftId);
  const [descriptionQuestionIds, setDescriptionQuestionIds] = useState<string[]>([]);
  const [advancedQuestionIds, setAdvancedQuestionIds] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [draftNotice, setDraftNotice] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [activeSectionId, setActiveSectionId] = useState("basic-info");
  const [dragOverQuestionId, setDragOverQuestionId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [pointsInputMap, setPointsInputMap] = useState<Record<string, string>>({});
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
        restoredQuestions.filter((question) => question.description.trim()).map((question) => question.draftId)
      );

      const firstIncomplete = restoredQuestions.find((question) => !question.text.trim());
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
      return Object.fromEntries(Object.entries(current).filter(([id]) => availableIds.has(id)));
    });

    if (expandedQuestionId && !questions.some((question) => question.draftId === expandedQuestionId)) {
      setExpandedQuestionId(null);
    }
  }, [questions, expandedQuestionId]);

  useEffect(() => {
    const observers = Object.entries(sectionRefs.current).filter(([, node]) => Boolean(node));
    if (observers.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visibleEntry = entries
          .filter((entry) => entry.isIntersecting)
          .sort((first, second) => second.intersectionRatio - first.intersectionRatio)[0];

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

  const reviewSummary = useMemo(
    () => ({
      totalQuestions: questions.length,
      autoScoredQuestions: questions.filter((question) => supportsCorrectAnswers(question.type)).length,
      detectorQuestions: questions.filter((question) =>
        question.type === QUESTION_TYPES.OPEN_ENDED || question.type === QUESTION_TYPES.SHORT_TEXT
      ).length,
      maxScore: questions.reduce((sum, question) => sum + Math.max(0, question.points), 0),
    }),
    [questions]
  );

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

  function setQuestion(index: number, updater: (question: QuestionDraft) => QuestionDraft) {
    setQuestions((current) => current.map((question, questionIndex) => (questionIndex === index ? updater(question) : question)));
  }

  function reorderQuestions(sourceId: string, targetId: string) {
    if (sourceId === targetId) return;

    setQuestions((current) => {
      const sourceIndex = current.findIndex((question) => question.draftId === sourceId);
      const targetIndex = current.findIndex((question) => question.draftId === targetId);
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
      setDescriptionQuestionIds((current) => [...new Set([...current, nextQuestion.draftId])]);
    }
    setDraftNotice(null);
  }

  function removeQuestion(index: number) {
    setQuestions((current) => current.filter((_, questionIndex) => questionIndex !== index));
    setDraftNotice(null);
  }

  function moveQuestion(index: number, direction: "up" | "down") {
    setQuestions((current) => {
      const nextQuestions = [...current];
      const targetIndex = direction === "up" ? index - 1 : index + 1;
      [nextQuestions[index], nextQuestions[targetIndex]] = [nextQuestions[targetIndex], nextQuestions[index]];
      return nextQuestions;
    });
    setDraftNotice(null);
  }

  function changeQuestionType(index: number, nextType: QuestionType) {
    setQuestion(index, (question) => ({
      ...question,
      type: nextType,
      correctAnswers: [],
      options: isChoiceQuestionType(nextType) ? (question.options.length >= 2 ? question.options : ["", ""]) : [],
      scaleMax: nextType === QUESTION_TYPES.SCALE ? Math.max(question.scaleMax, question.scaleMin + 1) : question.scaleMax,
    }));
    setDraftNotice(null);
  }

  function addOption(index: number) {
    setQuestion(index, (question) => ({ ...question, options: [...question.options, ""] }));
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
        correctAnswers: question.correctAnswers.map((answer) => (answer === previousValue ? value : answer)),
      };
    });
    setDraftNotice(null);
  }

  function removeOption(questionIndex: number, optionIndex: number) {
    setQuestion(questionIndex, (question) => {
      const removed = question.options[optionIndex];
      return {
        ...question,
        options: question.options.filter((_, currentOptionIndex) => currentOptionIndex !== optionIndex),
        correctAnswers: question.correctAnswers.filter((answer) => answer !== removed),
      };
    });
    setDraftNotice(null);
  }

  function toggleCorrectAnswer(questionIndex: number, answer: string) {
    setQuestion(questionIndex, (question) => {
      if (question.type === QUESTION_TYPES.SINGLE_CHOICE || question.type === QUESTION_TYPES.SCALE) {
        return { ...question, correctAnswers: question.correctAnswers[0] === answer ? [] : [answer] };
      }
      const isSelected = question.correctAnswers.includes(answer);
      return {
        ...question,
        correctAnswers: isSelected
          ? question.correctAnswers.filter((currentAnswer) => currentAnswer !== answer)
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
      current.includes(draftId) ? current.filter((currentId) => currentId !== draftId) : [...current, draftId]
    );
  }

  function toggleAdvanced(draftId: string) {
    setAdvancedQuestionIds((current) =>
      current.includes(draftId) ? current.filter((currentId) => currentId !== draftId) : [...current, draftId]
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
    setQuestion(questionIndex, (q) => ({ ...q, points: value }));
    setPointsInputMap((current) => {
      const next = { ...current };
      delete next[draftId];
      return next;
    });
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

    window.localStorage.setItem(BUILDER_DRAFT_STORAGE_KEY, JSON.stringify(payload));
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

  return (
    <div className="page-shell py-6 md:py-8">
      <Breadcrumbs className="mb-5" items={[{ label: "Тести", href: "/tests" }, { label: "Новий тест" }]} />
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-200 pb-4">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-neutral-500">
            <span className="font-medium text-neutral-700">Чернетка</span>
            <span className="text-neutral-300">·</span>
            <span>{title.trim() || "Без назви"}</span>
            <span className="text-neutral-300">·</span>
            <span>{reviewSummary.totalQuestions} питань</span>
            <span>{reviewSummary.maxScore} балів</span>
            {formattedSavedAt ? (
              <>
                <span className="text-neutral-300">·</span>
                <span>збережено о {formattedSavedAt}</span>
              </>
            ) : null}
          </div>

          <div className="flex items-center gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={previewBuilder} title="Попередній перегляд">
              <Eye className="h-4 w-4" aria-hidden="true" />
              <span className="ml-1.5">Перегляд</span>
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={saveDraft}>
              Зберегти чернетку
            </Button>
            <Button type="submit" variant="primary" size="sm" disabled={isSubmitting}>
              {isSubmitting ? "Створення..." : "Створити тест"}
            </Button>
          </div>
        </div>

        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-[-0.03em] text-neutral-950 md:text-3xl">
            Конструктор тесту
          </h1>
          <p className="max-w-3xl text-sm leading-6 text-neutral-600">
            Заповніть базову інформацію, додайте питання і перевірте параметри проходження перед створенням тесту.
          </p>
        </div>

        {error ? (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
        ) : null}

        {draftNotice ? (
          <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600">{draftNotice}</div>
        ) : null}

        <div className="grid items-start gap-5 xl:grid-cols-[230px_minmax(0,1fr)]">
          <aside className="xl:sticky xl:top-24 xl:self-start">
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white xl:max-h-[calc(100vh-7rem)] xl:overflow-y-auto">
              <div className="space-y-3 p-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-medium text-neutral-950">Структура тесту</h2>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={addQuestion}
                    aria-label="Додати питання"
                    title="Додати питання"
                    className="h-8 w-8 px-0"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </div>

                <nav className="space-y-1">
                  {[
                    { id: "basic-info", label: "Базова інформація" },
                    { id: "questions", label: "Питання" },
                    { id: "settings", label: "Налаштування" },
                  ].map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => scrollToSection(item.id)}
                      className={`flex w-full items-center gap-2 px-2.5 py-2 text-left text-sm transition-colors ${
                        activeSectionId === item.id
                          ? "bg-teal-600 text-white rounded-lg"
                          : "text-neutral-700 hover:bg-slate-100 rounded-lg"
                      }`}
                    >
                      <span>{item.label}</span>
                    </button>
                  ))}

                  <div className="border-t border-neutral-200 pt-2">
                    {questions.map((question, index) => {
                      const sectionId = `question-${question.draftId}`;
                      const validation = getQuestionValidation(question);
                      const typeMeta = getQuestionTypeMeta(question.type);
                      const TypeIcon = typeMeta.Icon;

                      return (
                        <button
                          key={question.draftId}
                          type="button"
                          onClick={() => {
                            setExpandedQuestionId(question.draftId);
                            scrollToSection(sectionId);
                          }}
                          className={`flex w-full items-center gap-2 px-2.5 py-2 text-left text-sm transition-colors ${
                            activeSectionId === sectionId
                              ? "bg-neutral-950 text-white"
                              : "text-neutral-700 hover:bg-neutral-100"
                          }`}
                        >
                          <TypeIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
                          <span className="w-5 shrink-0 text-xs opacity-70">{index + 1}</span>
                          <span className="min-w-0 flex-1 truncate">
                            {question.text.trim() || "Без тексту питання"}
                          </span>
                          {validation.complete ? (
                            <CheckCircle2 className="h-4 w-4 shrink-0 text-green-600" aria-hidden="true" />
                          ) : (
                            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </nav>
              </div>
            </div>

            <Card padding="none" className="mt-3 border-neutral-200">
              <div className="grid gap-px bg-neutral-200">
                <div className="flex items-center justify-between bg-white px-3 py-2">
                  <span className="text-xs text-neutral-500">Питань</span>
                  <span className="text-sm font-semibold text-neutral-950">{reviewSummary.totalQuestions}</span>
                </div>
                <div className="flex items-center justify-between bg-white px-3 py-2">
                  <span className="text-xs text-neutral-500">Балів</span>
                  <span className="text-sm font-semibold text-neutral-950">{reviewSummary.maxScore}</span>
                </div>
                <div className="flex items-center justify-between bg-white px-3 py-2">
                  <span className="flex items-center gap-1 text-xs text-neutral-500">
                    Автоперевірка
                    <span className="group relative">
                      <Info className="h-3 w-3 cursor-default text-neutral-400" aria-hidden="true" />
                      <span className="pointer-events-none absolute bottom-full left-1/2 z-20 mb-1.5 w-52 -translate-x-1/2 bg-neutral-900 px-2.5 py-2 text-[11px] leading-4 text-white opacity-0 transition-opacity group-hover:opacity-100">
                        Питання з варіантами відповіді та шкалою перевіряються автоматично. Відкриті й текстові відповіді потребують ручної перевірки.
                      </span>
                    </span>
                  </span>
                  <span className="text-sm font-semibold text-neutral-950">{reviewSummary.autoScoredQuestions}</span>
                </div>
                <div className="flex items-center justify-between bg-white px-3 py-2">
                  <span className="flex items-center gap-1 text-xs text-neutral-500">
                    Для детектора
                    <span className="group relative">
                      <Info className="h-3 w-3 cursor-default text-neutral-400" aria-hidden="true" />
                      <span className="pointer-events-none absolute bottom-full left-1/2 z-20 mb-1.5 w-52 -translate-x-1/2 bg-neutral-900 px-2.5 py-2 text-[11px] leading-4 text-white opacity-0 transition-opacity group-hover:opacity-100">
                        Текстові відповіді на питання типу «Текст» або «Короткий текст» можна перевіряти на AI-генерацію за допомогою детектора.
                      </span>
                    </span>
                  </span>
                  <span className="text-sm font-semibold text-neutral-950">{reviewSummary.detectorQuestions}</span>
                </div>
              </div>
            </Card>
          </aside>

          <div className="space-y-5">
            <div ref={registerSection("basic-info")} data-section-id="basic-info">
              <Card padding="none" className="border-neutral-200">
                <button
                  type="button"
                  onClick={() => setBasicInfoCollapsed((c) => !c)}
                  className="flex w-full items-center justify-between gap-4 p-4 text-left md:p-5"
                >
                  <div className="min-w-0">
                    <h2 className="text-base font-medium text-neutral-950">Базова інформація</h2>
                    <p className="mt-0.5 truncate text-sm text-neutral-500">
                      {basicInfoCollapsed
                        ? (title.trim() || "Без назви")
                        : "Назва і короткий опис тесту"}
                    </p>
                  </div>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-neutral-400 transition-transform ${basicInfoCollapsed ? "" : "rotate-180"}`}
                    aria-hidden="true"
                  />
                </button>

                {!basicInfoCollapsed ? (
                  <div className="grid gap-4 border-t border-neutral-100 px-4 pb-4 pt-3 md:px-5 md:pb-5">
                    <div className="space-y-1.5">
                      <label htmlFor="test-title" className="text-sm font-medium text-neutral-800">
                        Назва тесту
                      </label>
                      <Input
                        id="test-title"
                        value={title}
                        onChange={(event) => setTitle(event.target.value)}
                        placeholder="Наприклад: Вступний тест з академічного письма"
                        required
                        className={`${UNDERLINE_INPUT_CLASS} text-base`}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label htmlFor="test-description" className="text-sm font-medium text-neutral-800">
                        Опис
                      </label>
                      <Textarea
                        id="test-description"
                        value={description}
                        onChange={(event) => setDescription(event.target.value)}
                        rows={2}
                        placeholder="Короткі інструкції для респондентів або контекст тесту"
                        className={UNDERLINE_TEXTAREA_CLASS}
                      />
                    </div>
                  </div>
                ) : null}
              </Card>
            </div>

            <div ref={registerSection("questions")} data-section-id="questions" className="space-y-3">
              <div className="flex items-center justify-between gap-4">
                <h2 className="text-base font-medium text-neutral-950">Питання</h2>
                <Button type="button" variant="outline" size="sm" onClick={addQuestion}>
                  <Plus className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                  Додати питання
                </Button>
              </div>

              <div className="space-y-2">
                {questions.map((question, questionIndex) => {
                  const sectionId = `question-${question.draftId}`;
                  const answerOptions = getQuestionOptions(question)
                    .map((option) => option.trim())
                    .filter(Boolean);
                  const isExpanded = expandedQuestionId === question.draftId;
                  const showDescription = descriptionQuestionIds.includes(question.draftId);
                  const showAdvanced = advancedQuestionIds.includes(question.draftId);
                  const validation = getQuestionValidation(question);
                  const typeMeta = getQuestionTypeMeta(question.type);
                  const TypeIcon = typeMeta.Icon;

                  return (
                    <div
                      key={question.draftId}
                      ref={registerSection(sectionId)}
                      data-section-id={sectionId}
                      onDragOver={(event) => {
                        event.preventDefault();
                        setDragOverQuestionId(question.draftId);
                      }}
                      onDragLeave={() => {
                        if (dragOverQuestionId === question.draftId) setDragOverQuestionId(null);
                      }}
                      onDrop={(event) => {
                        event.preventDefault();
                        const sourceId = dragQuestionIdRef.current;
                        if (sourceId) reorderQuestions(sourceId, question.draftId);
                        dragQuestionIdRef.current = null;
                        setDragOverQuestionId(null);
                      }}
                    >
                      <Card
                        padding="none"
                        className={`border-neutral-200 transition-colors ${
                          dragOverQuestionId === question.draftId ? "border-teal-400" : ""
                        }`}
                      >
                        {/* Header row */}
                        <div className="flex items-center gap-1.5 px-3 py-2.5">
                          {/* Drag handle */}
                          <button
                            type="button"
                            draggable
                            onDragStart={() => {
                              dragQuestionIdRef.current = question.draftId;
                            }}
                            onDragEnd={() => {
                              dragQuestionIdRef.current = null;
                              setDragOverQuestionId(null);
                            }}
                            aria-label="Перетягнути питання"
                            title="Перетягнути питання"
                            className="shrink-0 cursor-grab touch-none text-neutral-400 transition-colors hover:text-neutral-700 active:cursor-grabbing focus-visible:outline-none"
                          >
                            <GripVertical className="h-4 w-4" aria-hidden="true" />
                          </button>

                          {/* Question number */}
                          <span className="w-5 shrink-0 text-center text-xs font-medium text-neutral-400">
                            {questionIndex + 1}
                          </span>

                          {/* Type icon */}
                          <span className="group relative shrink-0">
                            <TypeIcon className="h-4 w-4 text-neutral-500" aria-hidden="true" />
                            <span className="pointer-events-none absolute bottom-full left-1/2 z-20 mb-1.5 -translate-x-1/2 whitespace-nowrap bg-neutral-900 px-2 py-1 text-[11px] text-white opacity-0 transition-opacity group-hover:opacity-100">
                              {typeMeta.label}
                            </span>
                          </span>

                          {/* Question preview – click to toggle */}
                          <button
                            type="button"
                            onClick={() => toggleQuestionExpansion(question.draftId)}
                            className="min-w-0 flex-1 text-left"
                          >
                            <span
                              className={`block truncate text-sm ${
                                question.text.trim()
                                  ? "font-medium text-neutral-900"
                                  : "italic text-neutral-400"
                              }`}
                            >
                              {getQuestionPreview(question)}
                            </span>
                          </button>

                          {/* Status badges */}
                          <div className="flex shrink-0 items-center gap-1.5 pl-1">
                            <span className="inline-block rounded border border-neutral-200 bg-neutral-50 px-1.5 py-0.5 text-[11px] font-medium leading-none text-neutral-600">
                              {question.points} б
                            </span>
                            {question.required ? (
                              <span
                                className="text-neutral-400"
                                title="Обов'язкове питання"
                                aria-label="Обов'язкове питання"
                              >
                                <Asterisk className="h-3.5 w-3.5" aria-hidden="true" />
                              </span>
                            ) : null}
                            <span className="group relative">
                              {validation.complete ? (
                                <CheckCircle2 className="h-4 w-4 text-green-500" aria-hidden="true" />
                              ) : (
                                <AlertTriangle className="h-4 w-4 text-amber-500" aria-hidden="true" />
                              )}
                              <span className="pointer-events-none absolute bottom-full right-0 z-20 mb-1.5 whitespace-nowrap bg-neutral-900 px-2 py-1 text-[11px] text-white opacity-0 transition-opacity group-hover:opacity-100">
                                {validation.message}
                              </span>
                            </span>
                          </div>

                          {/* Separator */}
                          <div className="mx-0.5 h-4 w-px shrink-0 bg-neutral-200" />

                          {/* Action buttons */}
                          <div className="flex shrink-0 items-center">
                            <button
                              type="button"
                              onClick={() => moveQuestion(questionIndex, "up")}
                              disabled={questionIndex === 0}
                              aria-label="Перемістити питання вгору"
                              title="Вгору"
                              className="inline-flex h-7 w-7 items-center justify-center text-neutral-500 transition-colors hover:text-neutral-900 disabled:cursor-not-allowed disabled:opacity-30 focus-visible:outline-none"
                            >
                              <ChevronUp className="h-4 w-4" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => moveQuestion(questionIndex, "down")}
                              disabled={questionIndex === questions.length - 1}
                              aria-label="Перемістити питання вниз"
                              title="Вниз"
                              className="inline-flex h-7 w-7 items-center justify-center text-neutral-500 transition-colors hover:text-neutral-900 disabled:cursor-not-allowed disabled:opacity-30 focus-visible:outline-none"
                            >
                              <ChevronDown className="h-4 w-4" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => duplicateQuestion(questionIndex)}
                              aria-label="Дублювати питання"
                              title="Дублювати"
                              className="inline-flex h-7 w-7 items-center justify-center text-neutral-500 transition-colors hover:text-neutral-900 focus-visible:outline-none"
                            >
                              <Copy className="h-4 w-4" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => removeQuestion(questionIndex)}
                              aria-label="Видалити питання"
                              title="Видалити"
                              className="inline-flex h-7 w-7 items-center justify-center text-neutral-500 transition-colors hover:text-red-600 focus-visible:outline-none"
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                            <div className="mx-0.5 h-4 w-px bg-neutral-200" />
                            <button
                              type="button"
                              onClick={() => toggleQuestionExpansion(question.draftId)}
                              aria-expanded={isExpanded}
                              aria-label={isExpanded ? "Згорнути питання" : "Розгорнути питання"}
                              title={isExpanded ? "Згорнути" : "Розгорнути"}
                              className="inline-flex h-7 w-7 items-center justify-center text-neutral-600 transition-colors hover:text-neutral-950 focus-visible:outline-none"
                            >
                              {isExpanded ? (
                                <ChevronUp className="h-4 w-4" aria-hidden="true" />
                              ) : (
                                <ChevronDown className="h-4 w-4" aria-hidden="true" />
                              )}
                            </button>
                          </div>
                        </div>

                        {/* Expanded body */}
                        {isExpanded ? (
                          <div className="space-y-4 border-t border-neutral-100 px-4 pb-4 pt-3">

                            {/* Question text – primary field */}
                            <div className="space-y-1">
                              <label
                                htmlFor={`question-text-${question.draftId}`}
                                className="text-xs font-medium uppercase tracking-wide text-neutral-400"
                              >
                                Текст питання
                              </label>
                              <Input
                                id={`question-text-${question.draftId}`}
                                value={question.text}
                                onChange={(event) =>
                                  setQuestion(questionIndex, (currentQuestion) => ({
                                    ...currentQuestion,
                                    text: event.target.value,
                                  }))
                                }
                                placeholder="Введіть текст питання…"
                                required
                                className={`${UNDERLINE_INPUT_CLASS} text-base`}
                              />
                              {!question.text.trim() ? (
                                <p className="text-xs text-amber-600">Додайте текст питання.</p>
                              ) : null}
                            </div>

                            {/* Inline settings row */}
                            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-t border-neutral-100 py-2">
                              {/* Answer type */}
                              <div className="flex items-center gap-1.5">
                                <TypeIcon className="h-4 w-4 shrink-0 text-neutral-400" aria-hidden="true" />
                                <label
                                  htmlFor={`question-type-${question.draftId}`}
                                  className="whitespace-nowrap text-xs text-neutral-500"
                                >
                                  Тип:
                                </label>
                                <Select
                                  id={`question-type-${question.draftId}`}
                                  value={question.type}
                                  onChange={(event) =>
                                    changeQuestionType(questionIndex, event.target.value as QuestionType)
                                  }
                                  className="cursor-pointer border-0 bg-transparent py-0 pl-0 pr-5 text-sm text-neutral-900 focus-visible:ring-0"
                                >
                                  {QUESTION_TYPE_ORDER.map((value) => (
                                    <option key={value} value={value}>
                                      {getQuestionTypeMeta(value).label}
                                    </option>
                                  ))}
                                </Select>
                              </div>

                              <div className="h-3 w-px shrink-0 bg-neutral-200" />

                              {/* Points */}
                              <div className="flex items-center gap-1.5">
                                <label
                                  htmlFor={`question-points-${question.draftId}`}
                                  className="whitespace-nowrap text-xs text-neutral-500"
                                >
                                  Бали:
                                </label>
                                <Input
                                  id={`question-points-${question.draftId}`}
                                  type="text"
                                  inputMode="numeric"
                                  value={
                                    pointsInputMap[question.draftId] !== undefined
                                      ? pointsInputMap[question.draftId]
                                      : String(question.points)
                                  }
                                  onFocus={(event) => {
                                    event.target.select();
                                    handlePointsChange(question.draftId, String(question.points));
                                  }}
                                  onChange={(event) =>
                                    handlePointsChange(question.draftId, event.target.value)
                                  }
                                  onBlur={() => handlePointsBlur(questionIndex, question.draftId)}
                                  className={`w-14 border-0 border-b bg-transparent px-0 py-0 text-center text-sm text-neutral-950 focus-visible:ring-0 ${
                                    pointsInputMap[question.draftId] !== undefined &&
                                    (pointsInputMap[question.draftId] === "" ||
                                      isNaN(parseInt(pointsInputMap[question.draftId], 10)) ||
                                      parseInt(pointsInputMap[question.draftId], 10) < 0)
                                      ? "border-red-400 focus:border-red-500"
                                      : "border-neutral-300 focus:border-neutral-950"
                                  }`}
                                />
                                {(() => {
                                  const raw = pointsInputMap[question.draftId];
                                  if (raw !== undefined) {
                                    if (raw === "" || isNaN(parseInt(raw, 10)))
                                      return <span className="whitespace-nowrap text-xs text-red-500">введіть число</span>;
                                    if (parseInt(raw, 10) < 0)
                                      return <span className="whitespace-nowrap text-xs text-red-500">не менше 0</span>;
                                  } else if (question.points === 0) {
                                    return <span className="whitespace-nowrap text-xs text-neutral-400">0 = без балів</span>;
                                  }
                                  return null;
                                })()}
                              </div>

                              <div className="h-3 w-px shrink-0 bg-neutral-200" />

                              {/* Required */}
                              <label className="flex cursor-pointer select-none items-center gap-1.5 text-sm text-neutral-700">
                                <input
                                  type="checkbox"
                                  checked={question.required}
                                  onChange={(event) =>
                                    setQuestion(questionIndex, (currentQuestion) => ({
                                      ...currentQuestion,
                                      required: event.target.checked,
                                    }))
                                  }
                                  className="h-3.5 w-3.5 accent-neutral-950"
                                />
                                Обов&apos;язкове
                              </label>
                            </div>

                            {/* Answer options */}
                            {isChoiceQuestionType(question.type) ? (
                              <div className="space-y-2">
                                <div className="flex flex-wrap items-baseline justify-between gap-2">
                                  <span className="text-xs font-medium uppercase tracking-wide text-neutral-400">
                                    Варіанти відповіді
                                  </span>
                                  <span className="text-xs text-neutral-500">
                                    {question.type === QUESTION_TYPES.SINGLE_CHOICE
                                      ? "Позначте одну правильну відповідь."
                                      : "Позначте одну або кілька правильних відповідей."}
                                  </span>
                                </div>

                                <div className="space-y-0.5">
                                  {question.options.map((option, optionIndex) => {
                                    const trimmedOption = option.trim();
                                    const isCorrect = trimmedOption
                                      ? question.correctAnswers.includes(trimmedOption)
                                      : false;

                                    return (
                                      <div
                                        key={`${question.draftId}-option-${optionIndex}`}
                                        className="flex items-center gap-2"
                                      >
                                        <input
                                          type={
                                            question.type === QUESTION_TYPES.SINGLE_CHOICE
                                              ? "radio"
                                              : "checkbox"
                                          }
                                          name={`correct-${question.draftId}`}
                                          checked={isCorrect}
                                          disabled={!trimmedOption}
                                          onChange={() =>
                                            toggleCorrectAnswer(questionIndex, trimmedOption)
                                          }
                                          aria-label={`Правильна відповідь: варіант ${optionIndex + 1}`}
                                          className="h-4 w-4 shrink-0 accent-neutral-950"
                                        />
                                        <Input
                                          value={option}
                                          onChange={(event) =>
                                            updateOption(
                                              questionIndex,
                                              optionIndex,
                                              event.target.value
                                            )
                                          }
                                          placeholder={`Варіант ${optionIndex + 1}`}
                                          className={`${UNDERLINE_INPUT_CLASS} flex-1`}
                                        />
                                        <button
                                          type="button"
                                          onClick={() =>
                                            removeOption(questionIndex, optionIndex)
                                          }
                                          disabled={question.options.length <= 2}
                                          aria-label={`Прибрати варіант ${optionIndex + 1}`}
                                          title="Прибрати"
                                          className="inline-flex h-7 w-7 shrink-0 items-center justify-center text-neutral-500 transition-colors hover:text-neutral-900 disabled:cursor-not-allowed disabled:opacity-20 focus-visible:outline-none"
                                        >
                                          <X className="h-4 w-4" aria-hidden="true" />
                                        </button>
                                      </div>
                                    );
                                  })}
                                </div>

                                {supportsCorrectAnswers(question.type) &&
                                question.correctAnswers.length === 0 ? (
                                  <p className="text-xs text-amber-600">
                                    Позначте правильну відповідь.
                                  </p>
                                ) : null}

                                <button
                                  type="button"
                                  onClick={() => addOption(questionIndex)}
                                  className="inline-flex items-center gap-1.5 text-sm text-neutral-500 transition-colors hover:text-neutral-950"
                                >
                                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                                  Додати варіант
                                </button>
                              </div>
                            ) : null}

                            {/* Scale section */}
                            {question.type === QUESTION_TYPES.SCALE ? (
                              <div className="space-y-2">
                                <span className="text-xs font-medium uppercase tracking-wide text-neutral-400">
                                  Шкала
                                </span>
                                <div className="grid gap-3 sm:grid-cols-[80px_80px_minmax(0,1fr)]">
                                  <div className="space-y-1">
                                    <label
                                      htmlFor={`scale-min-${question.draftId}`}
                                      className="text-xs text-neutral-500"
                                    >
                                      Від
                                    </label>
                                    <Input
                                      id={`scale-min-${question.draftId}`}
                                      type="number"
                                      min={0}
                                      max={question.scaleMax - 1}
                                      value={question.scaleMin}
                                      onChange={(event) =>
                                        setQuestion(questionIndex, (currentQuestion) => ({
                                          ...currentQuestion,
                                          scaleMin: Number(event.target.value),
                                          correctAnswers: currentQuestion.correctAnswers.filter(
                                            (answer) =>
                                              getScaleRange({
                                                options: [
                                                  event.target.value,
                                                  String(currentQuestion.scaleMax),
                                                ],
                                              })
                                                .map(String)
                                                .includes(answer)
                                          ),
                                        }))
                                      }
                                      className={UNDERLINE_INPUT_CLASS}
                                    />
                                  </div>

                                  <div className="space-y-1">
                                    <label
                                      htmlFor={`scale-max-${question.draftId}`}
                                      className="text-xs text-neutral-500"
                                    >
                                      До
                                    </label>
                                    <Input
                                      id={`scale-max-${question.draftId}`}
                                      type="number"
                                      min={question.scaleMin + 1}
                                      max={20}
                                      value={question.scaleMax}
                                      onChange={(event) =>
                                        setQuestion(questionIndex, (currentQuestion) => ({
                                          ...currentQuestion,
                                          scaleMax: Number(event.target.value),
                                          correctAnswers: currentQuestion.correctAnswers.filter(
                                            (answer) =>
                                              getScaleRange({
                                                options: [
                                                  String(currentQuestion.scaleMin),
                                                  event.target.value,
                                                ],
                                              })
                                                .map(String)
                                                .includes(answer)
                                          ),
                                        }))
                                      }
                                      className={UNDERLINE_INPUT_CLASS}
                                    />
                                  </div>

                                  <div className="space-y-1">
                                    <span className="text-xs text-neutral-500">
                                      Правильне значення
                                    </span>
                                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                                      {answerOptions.map((value) => {
                                        const isActive = question.correctAnswers[0] === value;
                                        return (
                                          <button
                                            key={value}
                                            type="button"
                                            onClick={() =>
                                              toggleCorrectAnswer(questionIndex, value)
                                            }
                                            className={`flex h-7 min-w-7 items-center justify-center border px-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950 focus-visible:ring-offset-2 ${
                                              isActive
                                                ? "border-teal-600 bg-teal-600 text-white"
                                                : "border-slate-200 bg-white text-slate-700 hover:border-teal-400"
                                            }`}
                                          >
                                            {value}
                                          </button>
                                        );
                                      })}
                                    </div>
                                  </div>
                                </div>

                                {question.correctAnswers.length === 0 ? (
                                  <p className="text-xs text-amber-600">
                                    Позначте правильне значення.
                                  </p>
                                ) : null}
                              </div>
                            ) : null}

                            {/* Footer: secondary actions */}
                            <div className="flex flex-wrap items-center gap-4 border-t border-neutral-100 pt-3">
                              <button
                                type="button"
                                onClick={() => toggleDescription(question.draftId)}
                                className="inline-flex items-center gap-1.5 text-sm text-neutral-400 transition-colors hover:text-neutral-700"
                              >
                                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                                {showDescription ? "Сховати підказку" : "Додати підказку"}
                              </button>
                              <button
                                type="button"
                                onClick={() => toggleAdvanced(question.draftId)}
                                className="inline-flex items-center gap-1.5 text-sm text-neutral-400 transition-colors hover:text-neutral-700"
                              >
                                <Settings2 className="h-3.5 w-3.5" aria-hidden="true" />
                                {showAdvanced ? "Сховати додаткові" : "Розширені налаштування"}
                              </button>
                            </div>

                            {/* Optional description */}
                            {showDescription ? (
                              <div className="space-y-1">
                                <label
                                  htmlFor={`question-description-${question.draftId}`}
                                  className="text-xs font-medium text-neutral-500"
                                >
                                  Підказка або пояснення
                                </label>
                                <Textarea
                                  id={`question-description-${question.draftId}`}
                                  value={question.description}
                                  onChange={(event) =>
                                    setQuestion(questionIndex, (currentQuestion) => ({
                                      ...currentQuestion,
                                      description: event.target.value,
                                    }))
                                  }
                                  rows={2}
                                  placeholder="Необов'язково"
                                  className={UNDERLINE_TEXTAREA_CLASS}
                                />
                              </div>
                            ) : null}

                            {/* Optional advanced info */}
                            {showAdvanced ? (
                              <div className="text-xs leading-5 text-neutral-400">
                                {!supportsCorrectAnswers(question.type)
                                  ? "Для цього типу питання перевірка лишається ручною."
                                  : "Правильні відповіді використовуються для автоперевірки."}
                              </div>
                            ) : null}
                          </div>
                        ) : null}
                      </Card>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-col gap-3 border-t border-neutral-200 pt-4 sm:flex-row sm:items-center sm:justify-between">
                <Button type="button" variant="outline" size="sm" onClick={addQuestion}>
                  <Plus className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                  Додати питання
                </Button>
                <Button type="submit" variant="primary" size="sm" disabled={isSubmitting}>
                  {isSubmitting ? "Створення..." : "Створити тест"}
                </Button>
              </div>
            </div>

            <div ref={registerSection("settings")} data-section-id="settings">
              <Card padding="none" className="border-neutral-200">
                <button
                  type="button"
                  onClick={() => setSettingsCollapsed((c) => !c)}
                  className="flex w-full items-center justify-between gap-4 p-4 text-left"
                >
                  <div className="min-w-0">
                    <h2 className="text-base font-medium text-neutral-950">Налаштування проходження</h2>
                    <p className="mt-0.5 text-sm text-neutral-500">
                      {settingsCollapsed ? "Перемішування, ліміт часу, спроби" : "Параметри проходження тесту"}
                    </p>
                  </div>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-neutral-400 transition-transform ${settingsCollapsed ? "" : "rotate-180"}`}
                    aria-hidden="true"
                  />
                </button>

                {!settingsCollapsed ? (
                <div className="space-y-3 border-t border-neutral-100 p-4">
                  <details className="rounded-xl border border-slate-200 bg-white" open>
                    <summary className="cursor-pointer list-none px-3 py-2.5 text-sm font-medium text-neutral-900">
                      Базові
                    </summary>
                    <div className="space-y-3 border-t border-neutral-200 px-3 py-3">
                      <label className="flex items-start gap-3 text-sm text-neutral-700">
                        <input
                          type="checkbox"
                          checked={shuffleQuestions}
                          onChange={(event) => setShuffleQuestions(event.target.checked)}
                          className="mt-0.5 h-4 w-4 accent-neutral-950"
                        />
                        <span>
                          <span className="block font-medium text-neutral-900">Перемішувати питання</span>
                          <span className="mt-1 block leading-6 text-neutral-500">
                            Кожне проходження отримує інший порядок запитань.
                          </span>
                        </span>
                      </label>

                      <div className="border-t border-neutral-200 pt-3">
                        <label className="flex items-start gap-3 text-sm text-neutral-700">
                          <input
                            type="checkbox"
                            checked={timeLimitEnabled}
                            onChange={(event) => setTimeLimitEnabled(event.target.checked)}
                            className="mt-0.5 h-4 w-4 accent-neutral-950"
                          />
                          <span className="flex-1">
                            <span className="block font-medium text-neutral-900">Ліміт часу</span>
                            <span className="mt-1 block leading-6 text-neutral-500">
                              Таймер починається одразу після старту проходження.
                            </span>
                          </span>
                        </label>

                        {timeLimitEnabled ? (
                          <div className="mt-2 flex items-center gap-3">
                            <Input
                              type="number"
                              min={1}
                              max={180}
                              value={timeLimit}
                              onChange={(event) => setTimeLimit(Math.max(1, Number(event.target.value) || 1))}
                              className={`${UNDERLINE_INPUT_CLASS} w-20`}
                            />
                            <span className="text-sm text-neutral-500">хв</span>
                          </div>
                        ) : null}
                      </div>
                    </div>
                  </details>

                  <label className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-neutral-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isPublic}
                      onChange={(event) => setIsPublic(event.target.checked)}
                      className="h-4 w-4 accent-teal-600"
                    />
                    <span>
                      <span className="block font-medium text-neutral-900">Публічний тест</span>
                      <span className="block text-xs text-neutral-500 mt-0.5">Відображається у загальному списку тестів для всіх користувачів</span>
                    </span>
                  </label>

                  <details className="rounded-xl border border-slate-200 bg-white">
                    <summary className="cursor-pointer list-none px-3 py-2.5 text-sm font-medium text-neutral-900">
                      Додаткові
                    </summary>
                    <div className="space-y-3 border-t border-neutral-200 px-3 py-3">
                      <label className="flex items-start gap-3 text-sm text-neutral-700">
                        <input
                          type="checkbox"
                          checked={allowMultipleSubmissions}
                          onChange={(event) => setAllowMultipleSubmissions(event.target.checked)}
                          className="mt-0.5 h-4 w-4 accent-neutral-950"
                        />
                        <span>
                          <span className="block font-medium text-neutral-900">Кілька спроб</span>
                          <span className="mt-1 block leading-6 text-neutral-500">
                            Авторизований користувач зможе надіслати тест більше одного разу.
                          </span>
                        </span>
                      </label>

                      <div className="border-t border-neutral-200 pt-3">
                        <label className="flex items-start gap-3 text-sm text-neutral-700">
                          <input
                            type="checkbox"
                            checked={strictModeEnabled}
                            onChange={(event) => setStrictModeEnabled(event.target.checked)}
                            className="mt-0.5 h-4 w-4 accent-neutral-950"
                          />
                          <span>
                            <span className="block font-medium text-neutral-900">Строгий режим</span>
                            <span className="mt-1 block leading-6 text-neutral-500">
                              Вихід зі сторінки завершить сесію і надішле поточні відповіді.
                            </span>
                          </span>
                        </label>
                      </div>
                    </div>
                  </details>
                </div>
                ) : null}
              </Card>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}
