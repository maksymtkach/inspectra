"use client";

import Link from "next/link";
import { Check, RotateCcw, X } from "lucide-react";
import { Button, Card, SectionLabel } from "@/components/ui";

export function AssessmentHeader({
  progressLabel,
  subtitle,
  title,
}: {
  progressLabel: string;
  subtitle: string;
  title: string;
}) {
  return (
    <div className="mb-6 flex items-center justify-between">
      <p className="text-sm font-medium text-neutral-950">{title}</p>
      <span className="text-sm text-neutral-400">{progressLabel}</span>
      <span className="sr-only">{subtitle}</span>
    </div>
  );
}

export function AssessmentProgress({ value }: { value: number }) {
  return (
    <div className="mb-6">
      <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
        <div
          className="h-full rounded-full bg-teal-500 transition-all duration-300"
          style={{ width: `${value}%` }}
        />
      </div>
    </div>
  );
}

export function PromptCard({
  content,
  label,
}: {
  content: string;
  label: string;
}) {
  return (
    <div className="flex min-h-[140px] flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
      <SectionLabel as="div" className="mb-3">
        {label}
      </SectionLabel>
      <p className="text-xl font-medium leading-relaxed tracking-[-0.02em]">
        {content}
      </p>
    </div>
  );
}

export function CompletionActions({
  onRestart,
  restartLabel,
  setId,
}: {
  onRestart: () => void;
  restartLabel: string;
  setId: string;
}) {
  return (
    <div className="flex gap-3">
      <Button variant="outline" onClick={onRestart}>
        <RotateCcw size={14} className="mr-1.5" />
        {restartLabel}
      </Button>
      <Link href={`/flashcards/${setId}`}>
        <Button variant="primary">До набору</Button>
      </Link>
    </div>
  );
}

export function ResultBanner({
  correct,
  text,
}: {
  correct: boolean;
  text: string;
}) {
  return (
    <div
      className={`rounded-xl border p-4 text-sm ${
        correct
          ? "border-green-200 bg-green-50 text-green-800"
          : "border-red-200 bg-red-50 text-red-800"
      }`}
    >
      {text}
    </div>
  );
}

export function ResultList({
  items,
}: {
  items: {
    id: string;
    prompt: string;
    expected: string;
    actual?: string;
    correct: boolean;
    emptyLabel?: string;
  }[];
}) {
  return (
    <div className="mb-8 flex flex-col gap-3">
      {items.map((item) => (
        <Card key={item.id} padding="none">
          <div
            className={`flex items-start gap-3 border-l-4 p-4 ${
              item.correct ? "border-l-green-500" : "border-l-red-500"
            }`}
          >
            {item.correct ? (
              <Check size={16} className="mt-0.5 shrink-0 text-green-600" />
            ) : (
              <X size={16} className="mt-0.5 shrink-0 text-red-500" />
            )}
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-neutral-950">{item.prompt}</p>
              <p className="mt-0.5 text-sm text-neutral-500">
                Правильно: {item.expected}
              </p>
              {!item.correct && item.actual && (
                <p className="mt-0.5 text-sm text-red-600">
                  Ваша відповідь: {item.actual}
                </p>
              )}
              {!item.correct && !item.actual && item.emptyLabel && (
                <p className="mt-0.5 text-sm italic text-red-400">
                  {item.emptyLabel}
                </p>
              )}
            </div>
          </div>
        </Card>
      ))}
    </div>
  );
}

export function AnswerOptions({
  onSelect,
  options,
  selected,
  showResults = false,
  correctValue,
}: {
  onSelect: (value: string) => void;
  options: string[];
  selected: string | null;
  showResults?: boolean;
  correctValue?: string;
}) {
  return (
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
      {options.map((option) => {
        const isSelected = selected === option;
        const isRight = option === correctValue;
        let className =
          "rounded-xl border p-4 text-left text-sm transition-all duration-150 ";

        if (!showResults) {
          className +=
            "cursor-pointer border-slate-200 hover:border-teal-400 hover:bg-teal-50/50";
        } else if (isRight) {
          className += "cursor-default border-green-400 bg-green-50 text-green-800";
        } else if (isSelected) {
          className += "cursor-default border-red-400 bg-red-50 text-red-800";
        } else {
          className += "cursor-default border-slate-100 text-slate-400";
        }

        return (
          <button
            key={option}
            className={className}
            onClick={() => onSelect(option)}
            disabled={showResults}
          >
            <div className="flex items-center gap-2">
              {showResults && isRight && (
                <Check size={13} className="shrink-0 text-green-600" />
              )}
              {showResults && isSelected && !isRight && (
                <X size={13} className="shrink-0 text-red-500" />
              )}
              {option}
            </div>
          </button>
        );
      })}
    </div>
  );
}
