"use client";

import { Input, Textarea } from "@/components/ui";
import type { AnswerValue, Question } from "@core/types";
import { QUESTION_TYPES } from "@core/constants";
import { getScaleRange } from "@core/utils";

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

export function QuestionAnswerField({
  question,
  value,
  onAnswerChange,
  onTextAnswerChange,
  onMultipleChoiceChange,
  onPaste,
}: {
  question: Question;
  value: AnswerValue;
  onAnswerChange: (questionId: string, value: AnswerValue) => void;
  onTextAnswerChange: (questionId: string, value: string) => void;
  onMultipleChoiceChange: (questionId: string, option: string, checked: boolean) => void;
  onPaste: (questionId: string) => void;
}) {
  if (question.type === QUESTION_TYPES.OPEN_ENDED || question.type === QUESTION_TYPES.SHORT_TEXT) {
    const textValue = typeof value === "string" ? value : "";

    return question.type === QUESTION_TYPES.OPEN_ENDED ? (
      <Textarea
        value={textValue}
        onChange={(e) => onTextAnswerChange(question.id, e.target.value)}
        onPaste={() => onPaste(question.id)}
        rows={6}
        placeholder="Введіть розгорнуту відповідь"
      />
    ) : (
      <Input
        value={textValue}
        onChange={(e) => onTextAnswerChange(question.id, e.target.value)}
        onPaste={() => onPaste(question.id)}
        placeholder="Введіть коротку відповідь"
      />
    );
  }

  if (question.type === QUESTION_TYPES.SCALE) {
    return (
      <ScaleInput
        question={question}
        value={typeof value === "string" ? value : ""}
        onChange={(nextValue) => onAnswerChange(question.id, nextValue)}
      />
    );
  }

  if (question.type === QUESTION_TYPES.SINGLE_CHOICE) {
    return (
      <div className="grid gap-2">
        {question.options?.map((option) => (
          <label
            key={option}
            className={`flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 text-sm transition-all duration-150 ${
              value === option
                ? "border-teal-300 bg-teal-50 text-teal-900"
                : "border-slate-200 bg-slate-50 text-slate-700 hover:border-teal-200 hover:bg-teal-50/50"
            }`}
          >
            <input
              type="radio"
              name={question.id}
              value={option}
              checked={value === option}
              onChange={() => onAnswerChange(question.id, option)}
              className="h-4 w-4 accent-teal-600"
            />
            <span>{option}</span>
          </label>
        ))}
      </div>
    );
  }

  if (question.type === QUESTION_TYPES.MULTIPLE_CHOICE) {
    const selected = Array.isArray(value) ? value : [];

    return (
      <div className="grid gap-2">
        {question.options?.map((option) => {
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
                onChange={(e) => onMultipleChoiceChange(question.id, option, e.target.checked)}
                className="h-4 w-4 accent-teal-600"
              />
              <span>{option}</span>
            </label>
          );
        })}
      </div>
    );
  }

  return null;
}

export function QuestionPreviewField({ question }: { question: Question }) {
  if (question.type === QUESTION_TYPES.OPEN_ENDED || question.type === QUESTION_TYPES.SHORT_TEXT) {
    return (
      <div
        className={`rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-400 ${
          question.type === QUESTION_TYPES.OPEN_ENDED ? "min-h-[96px]" : ""
        }`}
      >
        {question.type === QUESTION_TYPES.OPEN_ENDED
          ? "Розгорнута відповідь студента"
          : "Коротка відповідь студента"}
      </div>
    );
  }

  if (question.type === QUESTION_TYPES.SCALE) {
    return (
      <p className="text-sm text-slate-400">
        Шкала від {question.options?.[0]} до {question.options?.[1]}
      </p>
    );
  }

  if (
    (question.type === QUESTION_TYPES.SINGLE_CHOICE ||
      question.type === QUESTION_TYPES.MULTIPLE_CHOICE) &&
    question.options
  ) {
    return (
      <div className="grid gap-2">
        {question.options.map((option) => {
          const isCorrect = question.correctAnswers?.includes(option);
          return (
            <div
              key={option}
              className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-sm ${
                isCorrect
                  ? "border-teal-200 bg-teal-50 text-teal-900"
                  : "border-slate-200 bg-slate-50 text-slate-600"
              }`}
            >
              <span
                className={`h-4 w-4 shrink-0 border ${
                  question.type === QUESTION_TYPES.SINGLE_CHOICE ? "rounded-full" : "rounded-sm"
                } ${isCorrect ? "border-teal-400 bg-teal-400" : "border-slate-300 bg-white"}`}
              />
              <span>{option}</span>
              {isCorrect && <span className="ml-auto text-xs text-teal-600">правильна</span>}
            </div>
          );
        })}
      </div>
    );
  }

  return null;
}
