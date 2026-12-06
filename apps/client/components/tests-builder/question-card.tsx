"use client";

import {
  AlertTriangle,
  Asterisk,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  GripVertical,
  Pencil,
  Plus,
  Settings2,
  Trash2,
  X,
} from "lucide-react";
import { Card, Input, Select, Textarea } from "@/components/ui";
import {
  getQuestionOptions,
  getQuestionPreview,
  getQuestionTypeMeta,
  getQuestionValidation,
  QUESTION_TYPE_ORDER,
  type QuestionDraft,
  UNDERLINE_INPUT_CLASS,
  UNDERLINE_TEXTAREA_CLASS,
} from "@/components/tests-builder/shared";
import type { QuestionType } from "@core/types";
import { QUESTION_TYPES } from "@core/constants";
import { getScaleRange, isChoiceQuestionType, supportsCorrectAnswers } from "@core/utils";

export function BuilderQuestionCard({
  dragOverQuestionId,
  dragQuestionIdRef,
  expandedQuestionId,
  advancedQuestionIds,
  descriptionQuestionIds,
  isLastQuestion,
  onAddOption,
  onChangeQuestionType,
  onDuplicateQuestion,
  onHandlePointsBlur,
  onHandlePointsChange,
  onMoveQuestion,
  onQuestionDrop,
  onRemoveOption,
  onRemoveQuestion,
  onReorderQuestions,
  onSetQuestionText,
  onSetQuestionDescription,
  onSetQuestionRequired,
  onSetScaleMax,
  onSetScaleMin,
  onToggleAdvanced,
  onToggleCorrectAnswer,
  onToggleDescription,
  onToggleExpansion,
  onUpdateOption,
  pointsInputMap,
  question,
  questionIndex,
  registerSection,
  setDragOverQuestionId,
}: {
  dragOverQuestionId: string | null;
  dragQuestionIdRef: React.MutableRefObject<string | null>;
  expandedQuestionId: string | null;
  advancedQuestionIds: string[];
  descriptionQuestionIds: string[];
  isLastQuestion: boolean;
  onAddOption: (questionIndex: number) => void;
  onChangeQuestionType: (questionIndex: number, nextType: QuestionType) => void;
  onDuplicateQuestion: (index: number) => void;
  onHandlePointsBlur: (questionIndex: number, draftId: string) => void;
  onHandlePointsChange: (draftId: string, raw: string) => void;
  onMoveQuestion: (index: number, direction: "up" | "down") => void;
  onQuestionDrop: (targetId: string) => void;
  onRemoveOption: (questionIndex: number, optionIndex: number) => void;
  onRemoveQuestion: (index: number) => void;
  onReorderQuestions: (sourceId: string, targetId: string) => void;
  onSetQuestionText: (questionIndex: number, value: string) => void;
  onSetQuestionDescription: (questionIndex: number, value: string) => void;
  onSetQuestionRequired: (questionIndex: number, required: boolean) => void;
  onSetScaleMax: (questionIndex: number, value: string) => void;
  onSetScaleMin: (questionIndex: number, value: string) => void;
  onToggleAdvanced: (draftId: string) => void;
  onToggleCorrectAnswer: (questionIndex: number, answer: string) => void;
  onToggleDescription: (draftId: string) => void;
  onToggleExpansion: (draftId: string) => void;
  onUpdateOption: (questionIndex: number, optionIndex: number, value: string) => void;
  pointsInputMap: Record<string, string>;
  question: QuestionDraft;
  questionIndex: number;
  registerSection: (sectionId: string) => (node: HTMLDivElement | null) => void;
  setDragOverQuestionId: (value: string | null) => void;
}) {
  const sectionId = `question-${question.draftId}`;
  const answerOptions = getQuestionOptions(question).map((option) => option.trim()).filter(Boolean);
  const isExpanded = expandedQuestionId === question.draftId;
  const showDescription = descriptionQuestionIds.includes(question.draftId);
  const showAdvanced = advancedQuestionIds.includes(question.draftId);
  const validation = getQuestionValidation(question);
  const typeMeta = getQuestionTypeMeta(question.type);
  const TypeIcon = typeMeta.Icon;

  return (
    <div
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
        if (sourceId) onReorderQuestions(sourceId, question.draftId);
        dragQuestionIdRef.current = null;
        setDragOverQuestionId(null);
        onQuestionDrop(question.draftId);
      }}
    >
      <Card
        padding="none"
        className={`border-neutral-200 transition-colors ${
          dragOverQuestionId === question.draftId ? "border-teal-400" : ""
        }`}
      >
        <div className="flex items-center gap-1.5 px-3 py-2.5">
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

          <span className="w-5 shrink-0 text-center text-xs font-medium text-neutral-400">
            {questionIndex + 1}
          </span>

          <span className="group relative shrink-0">
            <TypeIcon className="h-4 w-4 text-neutral-500" aria-hidden="true" />
            <span className="pointer-events-none absolute bottom-full left-1/2 z-20 mb-1.5 -translate-x-1/2 whitespace-nowrap bg-neutral-900 px-2 py-1 text-[11px] text-white opacity-0 transition-opacity group-hover:opacity-100">
              {typeMeta.label}
            </span>
          </span>

          <button
            type="button"
            onClick={() => onToggleExpansion(question.draftId)}
            className="min-w-0 flex-1 text-left"
          >
            <span
              className={`block truncate text-sm ${
                question.text.trim() ? "font-medium text-neutral-900" : "italic text-neutral-400"
              }`}
            >
              {getQuestionPreview(question)}
            </span>
          </button>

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

          <div className="mx-0.5 h-4 w-px shrink-0 bg-neutral-200" />

          <div className="flex shrink-0 items-center">
            <button
              type="button"
              onClick={() => onMoveQuestion(questionIndex, "up")}
              disabled={questionIndex === 0}
              aria-label="Перемістити питання вгору"
              title="Вгору"
              className="inline-flex h-7 w-7 items-center justify-center text-neutral-500 transition-colors hover:text-neutral-900 disabled:cursor-not-allowed disabled:opacity-30 focus-visible:outline-none"
            >
              <ChevronUp className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onMoveQuestion(questionIndex, "down")}
              disabled={isLastQuestion}
              aria-label="Перемістити питання вниз"
              title="Вниз"
              className="inline-flex h-7 w-7 items-center justify-center text-neutral-500 transition-colors hover:text-neutral-900 disabled:cursor-not-allowed disabled:opacity-30 focus-visible:outline-none"
            >
              <ChevronDown className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onDuplicateQuestion(questionIndex)}
              aria-label="Дублювати питання"
              title="Дублювати"
              className="inline-flex h-7 w-7 items-center justify-center text-neutral-500 transition-colors hover:text-neutral-900 focus-visible:outline-none"
            >
              <Copy className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onRemoveQuestion(questionIndex)}
              aria-label="Видалити питання"
              title="Видалити"
              className="inline-flex h-7 w-7 items-center justify-center text-neutral-500 transition-colors hover:text-red-600 focus-visible:outline-none"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
            </button>
            <div className="mx-0.5 h-4 w-px bg-neutral-200" />
            <button
              type="button"
              onClick={() => onToggleExpansion(question.draftId)}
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

        {isExpanded ? (
          <div className="space-y-4 border-t border-neutral-100 px-4 pb-4 pt-3">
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
                onChange={(event) => onSetQuestionText(questionIndex, event.target.value)}
                placeholder="Введіть текст питання…"
                required
                className={`${UNDERLINE_INPUT_CLASS} text-base`}
              />
              {!question.text.trim() ? (
                <p className="text-xs text-amber-600">Додайте текст питання.</p>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-t border-neutral-100 py-2">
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
                  onChange={(event) => onChangeQuestionType(questionIndex, event.target.value as QuestionType)}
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
                    onHandlePointsChange(question.draftId, String(question.points));
                  }}
                  onChange={(event) => onHandlePointsChange(question.draftId, event.target.value)}
                  onBlur={() => onHandlePointsBlur(questionIndex, question.draftId)}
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
                    if (raw === "" || isNaN(parseInt(raw, 10))) {
                      return <span className="whitespace-nowrap text-xs text-red-500">введіть число</span>;
                    }
                    if (parseInt(raw, 10) < 0) {
                      return <span className="whitespace-nowrap text-xs text-red-500">не менше 0</span>;
                    }
                  } else if (question.points === 0) {
                    return <span className="whitespace-nowrap text-xs text-neutral-400">0 = без балів</span>;
                  }
                  return null;
                })()}
              </div>

              <div className="h-3 w-px shrink-0 bg-neutral-200" />

              <label className="flex cursor-pointer select-none items-center gap-1.5 text-sm text-neutral-700">
                <input
                  type="checkbox"
                  checked={question.required}
                  onChange={(event) => onSetQuestionRequired(questionIndex, event.target.checked)}
                  className="h-3.5 w-3.5 accent-neutral-950"
                />
                Обов&apos;язкове
              </label>
            </div>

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
                            question.type === QUESTION_TYPES.SINGLE_CHOICE ? "radio" : "checkbox"
                          }
                          name={`correct-${question.draftId}`}
                          checked={isCorrect}
                          disabled={!trimmedOption}
                          onChange={() => onToggleCorrectAnswer(questionIndex, trimmedOption)}
                          aria-label={`Правильна відповідь: варіант ${optionIndex + 1}`}
                          className="h-4 w-4 shrink-0 accent-neutral-950"
                        />
                        <Input
                          value={option}
                          onChange={(event) => onUpdateOption(questionIndex, optionIndex, event.target.value)}
                          placeholder={`Варіант ${optionIndex + 1}`}
                          className={`${UNDERLINE_INPUT_CLASS} flex-1`}
                        />
                        <button
                          type="button"
                          onClick={() => onRemoveOption(questionIndex, optionIndex)}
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

                {supportsCorrectAnswers(question.type) && question.correctAnswers.length === 0 ? (
                  <p className="text-xs text-amber-600">Позначте правильну відповідь.</p>
                ) : null}

                <button
                  type="button"
                  onClick={() => onAddOption(questionIndex)}
                  className="inline-flex items-center gap-1.5 text-sm text-neutral-500 transition-colors hover:text-neutral-950"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Додати варіант
                </button>
              </div>
            ) : null}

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
                      onChange={(event) => onSetScaleMin(questionIndex, event.target.value)}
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
                      onChange={(event) => onSetScaleMax(questionIndex, event.target.value)}
                      className={UNDERLINE_INPUT_CLASS}
                    />
                  </div>

                  <div className="space-y-1">
                    <span className="text-xs text-neutral-500">Правильне значення</span>
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      {answerOptions.map((value) => {
                        const isActive = question.correctAnswers[0] === value;
                        return (
                          <button
                            key={value}
                            type="button"
                            onClick={() => onToggleCorrectAnswer(questionIndex, value)}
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
                  <p className="text-xs text-amber-600">Позначте правильне значення.</p>
                ) : null}
              </div>
            ) : null}

            <div className="flex flex-wrap items-center gap-4 border-t border-neutral-100 pt-3">
              <button
                type="button"
                onClick={() => onToggleDescription(question.draftId)}
                className="inline-flex items-center gap-1.5 text-sm text-neutral-400 transition-colors hover:text-neutral-700"
              >
                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                {showDescription ? "Сховати підказку" : "Додати підказку"}
              </button>
              <button
                type="button"
                onClick={() => onToggleAdvanced(question.draftId)}
                className="inline-flex items-center gap-1.5 text-sm text-neutral-400 transition-colors hover:text-neutral-700"
              >
                <Settings2 className="h-3.5 w-3.5" aria-hidden="true" />
                {showAdvanced ? "Сховати додаткові" : "Розширені налаштування"}
              </button>
            </div>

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
                  onChange={(event) => onSetQuestionDescription(questionIndex, event.target.value)}
                  rows={2}
                  placeholder="Необов'язково"
                  className={UNDERLINE_TEXTAREA_CLASS}
                />
              </div>
            ) : null}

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
}
