"use client";

import { Card, Input } from "@/components/ui";
import { QUESTION_TYPE_LABELS } from "@/lib/constants";
import type { Test } from "@core/types";

export function TestMetaSection({
  description,
  onDescriptionChange,
  onTitleChange,
  title,
}: {
  description: string;
  onDescriptionChange: (value: string) => void;
  onTitleChange: (value: string) => void;
  title: string;
}) {
  return (
    <Card>
      <div className="flex flex-col gap-4">
        <div>
          <label className="mb-2 block text-[10px] font-medium uppercase tracking-widest text-neutral-400">
            Назва *
          </label>
          <Input
            value={title}
            onChange={(event) => onTitleChange(event.target.value)}
            placeholder="Назва тесту"
            className="text-base"
          />
        </div>
        <div>
          <label className="mb-2 block text-[10px] font-medium uppercase tracking-widest text-neutral-400">
            Опис
          </label>
          <Input
            value={description}
            onChange={(event) => onDescriptionChange(event.target.value)}
            placeholder="Короткий опис тесту..."
          />
        </div>
      </div>
    </Card>
  );
}

export function TestSettingsSection({
  allowMultiple,
  onAllowMultipleChange,
  onShuffleQuestionsChange,
  onStrictModeChange,
  onTimeLimitChange,
  shuffleQuestions,
  strictMode,
  timeLimit,
}: {
  allowMultiple: boolean;
  onAllowMultipleChange: (value: boolean) => void;
  onShuffleQuestionsChange: (value: boolean) => void;
  onStrictModeChange: (value: boolean) => void;
  onTimeLimitChange: (value: string) => void;
  shuffleQuestions: boolean;
  strictMode: boolean;
  timeLimit: string;
}) {
  return (
    <Card>
      <p className="mb-4 text-[10px] font-medium uppercase tracking-widest text-neutral-400">
        Налаштування
      </p>
      <div className="flex flex-col gap-4">
        <ToggleRow
          checked={shuffleQuestions}
          description="Питання подаються у випадковому порядку"
          label="Перемішати питання"
          onChange={onShuffleQuestionsChange}
        />
        <Divider />
        <ToggleRow
          checked={allowMultiple}
          description="Дозволити здавати тест більше одного разу"
          label="Кілька спроб"
          onChange={onAllowMultipleChange}
        />
        <Divider />
        <ToggleRow
          checked={strictMode}
          description="Тест завершується при виході з вкладки"
          label="Строгий режим"
          onChange={onStrictModeChange}
        />
        <Divider />
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-neutral-950">
              Ліміт часу (хвилини)
            </p>
            <p className="mt-0.5 text-xs text-neutral-400">
              Залиште порожнім, щоб прибрати обмеження
            </p>
          </div>
          <input
            type="number"
            min="1"
            max="300"
            value={timeLimit}
            onChange={(event) => onTimeLimitChange(event.target.value)}
            placeholder="—"
            className="w-20 rounded-xl border border-slate-200 px-3 py-2 text-center text-sm outline-none transition-all focus:border-teal-400 focus:ring-2 focus:ring-teal-400/20"
          />
        </div>
      </div>
    </Card>
  );
}

function ToggleRow({
  checked,
  description,
  label,
  onChange,
}: {
  checked: boolean;
  description: string;
  label: string;
  onChange: (value: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4">
      <div>
        <p className="text-sm font-medium text-neutral-950">{label}</p>
        <p className="mt-0.5 text-xs text-neutral-400">{description}</p>
      </div>
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="h-4 w-4 shrink-0 rounded border-slate-300 accent-teal-600"
      />
    </label>
  );
}

function Divider() {
  return <div className="h-px bg-neutral-100" />;
}

export function TestQuestionsReadonly({ test }: { test: Test }) {
  if (test.questions.length === 0) return null;

  return (
    <div>
      <div className="mb-3 flex items-center gap-2">
        <p className="text-[10px] font-medium uppercase tracking-widest text-neutral-400">
          Питання
        </p>
        <span className="text-[10px] text-neutral-300">
          · не редагуються після створення
        </span>
      </div>
      <div className="flex flex-col gap-2">
        {test.questions.map((question, index) => (
          <div
            key={question.id}
            className="flex items-start gap-3 rounded-xl border border-slate-100 bg-slate-50 px-4 py-3"
          >
            <span className="mt-0.5 shrink-0 font-mono text-xs text-neutral-400">
              {index + 1}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm text-neutral-700">
                {question.text}
              </p>
              <p className="mt-0.5 text-[10px] text-neutral-400">
                {QUESTION_TYPE_LABELS[question.type]} · {question.points}{" "}
                {question.points === 1 ? "бал" : "балів"}
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
