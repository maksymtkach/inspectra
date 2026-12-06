"use client";

import { AlertTriangle, CheckCircle2, Info, Plus } from "lucide-react";
import { Button, Card } from "@/components/ui";
import {
  getQuestionTypeMeta,
  getQuestionValidation,
  type QuestionDraft,
  type ReviewSummary,
} from "@/components/tests-builder/shared";

export function BuilderSidebar({
  activeSectionId,
  onAddQuestion,
  onOpenQuestion,
  onScrollToSection,
  questions,
  reviewSummary,
}: {
  activeSectionId: string;
  onAddQuestion: () => void;
  onOpenQuestion: (draftId: string) => void;
  onScrollToSection: (sectionId: string) => void;
  questions: QuestionDraft[];
  reviewSummary: ReviewSummary;
}) {
  return (
    <aside className="xl:sticky xl:top-24 xl:self-start">
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white xl:max-h-[calc(100vh-7rem)] xl:overflow-y-auto">
        <div className="space-y-3 p-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-medium text-neutral-950">Структура тесту</h2>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onAddQuestion}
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
                onClick={() => onScrollToSection(item.id)}
                className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm transition-colors ${
                  activeSectionId === item.id
                    ? "bg-teal-600 text-white"
                    : "text-neutral-700 hover:bg-slate-100"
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
                    onClick={() => onOpenQuestion(question.draftId)}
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
  );
}
