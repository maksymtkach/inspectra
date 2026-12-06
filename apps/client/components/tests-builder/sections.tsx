"use client";

import { ChevronDown } from "lucide-react";
import { Card, Input, Textarea } from "@/components/ui";
import {
  UNDERLINE_INPUT_CLASS,
  UNDERLINE_TEXTAREA_CLASS,
} from "@/components/tests-builder/shared";

export function BasicInfoSection({
  basicInfoCollapsed,
  description,
  onDescriptionChange,
  onToggleCollapsed,
  onTitleChange,
  title,
}: {
  basicInfoCollapsed: boolean;
  description: string;
  onDescriptionChange: (value: string) => void;
  onToggleCollapsed: () => void;
  onTitleChange: (value: string) => void;
  title: string;
}) {
  return (
    <Card padding="none" className="border-neutral-200">
      <button
        type="button"
        onClick={onToggleCollapsed}
        className="flex w-full items-center justify-between gap-4 p-4 text-left md:p-5"
      >
        <div className="min-w-0">
          <h2 className="text-base font-medium text-neutral-950">Базова інформація</h2>
          <p className="mt-0.5 truncate text-sm text-neutral-500">
            {basicInfoCollapsed ? title.trim() || "Без назви" : "Назва і короткий опис тесту"}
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
              onChange={(event) => onTitleChange(event.target.value)}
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
              onChange={(event) => onDescriptionChange(event.target.value)}
              rows={2}
              placeholder="Короткі інструкції для респондентів або контекст тесту"
              className={UNDERLINE_TEXTAREA_CLASS}
            />
          </div>
        </div>
      ) : null}
    </Card>
  );
}

export function SettingsSection({
  allowMultipleSubmissions,
  isPublic,
  onAllowMultipleSubmissionsChange,
  onIsPublicChange,
  onSettingsCollapsedToggle,
  onShuffleQuestionsChange,
  onStrictModeEnabledChange,
  onTimeLimitChange,
  onTimeLimitEnabledChange,
  settingsCollapsed,
  shuffleQuestions,
  strictModeEnabled,
  timeLimit,
  timeLimitEnabled,
}: {
  allowMultipleSubmissions: boolean;
  isPublic: boolean;
  onAllowMultipleSubmissionsChange: (value: boolean) => void;
  onIsPublicChange: (value: boolean) => void;
  onSettingsCollapsedToggle: () => void;
  onShuffleQuestionsChange: (value: boolean) => void;
  onStrictModeEnabledChange: (value: boolean) => void;
  onTimeLimitChange: (value: number) => void;
  onTimeLimitEnabledChange: (value: boolean) => void;
  settingsCollapsed: boolean;
  shuffleQuestions: boolean;
  strictModeEnabled: boolean;
  timeLimit: number;
  timeLimitEnabled: boolean;
}) {
  return (
    <Card padding="none" className="border-neutral-200">
      <button
        type="button"
        onClick={onSettingsCollapsedToggle}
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
                  onChange={(event) => onShuffleQuestionsChange(event.target.checked)}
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
                    onChange={(event) => onTimeLimitEnabledChange(event.target.checked)}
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
                      onChange={(event) => onTimeLimitChange(Math.max(1, Number(event.target.value) || 1))}
                      className={`${UNDERLINE_INPUT_CLASS} w-20`}
                    />
                    <span className="text-sm text-neutral-500">хв</span>
                  </div>
                ) : null}
              </div>
            </div>
          </details>

          <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-neutral-700">
            <input
              type="checkbox"
              checked={isPublic}
              onChange={(event) => onIsPublicChange(event.target.checked)}
              className="h-4 w-4 accent-teal-600"
            />
            <span>
              <span className="block font-medium text-neutral-900">Публічний тест</span>
              <span className="mt-0.5 block text-xs text-neutral-500">
                Відображається у загальному списку тестів для всіх користувачів
              </span>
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
                  onChange={(event) => onAllowMultipleSubmissionsChange(event.target.checked)}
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
                    onChange={(event) => onStrictModeEnabledChange(event.target.checked)}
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
  );
}
