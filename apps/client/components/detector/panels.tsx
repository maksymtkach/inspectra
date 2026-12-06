"use client";

import { useState } from "react";
import { Button, Card, SectionLabel } from "@/components/ui";
import {
  formatSignalList,
  getConfidenceText,
  getExplanation,
  getModelVerdictText,
  getVerdictAccent,
  getVerdictDescription,
  getVerdictLabel,
  isShortText,
  MODEL_LABELS,
  MODEL_ORDER,
  translateWarning,
  type AiModelResult,
} from "@/components/detector/shared";
import type { AiDetectionResult } from "@core/types";

export function Scale({ score, accent }: { score: number; accent: string }) {
  const aiPercent = Math.round(score * 100);
  const humanPercent = 100 - aiPercent;

  return (
    <div className="mt-4">
      <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
        <div
          className="h-full rounded-full transition-all duration-700"
          style={{ width: `${aiPercent}%`, backgroundColor: accent }}
        />
      </div>
      <div className="mt-1.5 flex justify-between text-xs text-slate-400">
        <span>Людина {humanPercent}%</span>
        <span>ШІ {aiPercent}%</span>
      </div>
    </div>
  );
}

function TechnicalLine({ name, model }: { name: string; model: AiModelResult }) {
  return (
    <div className="grid grid-cols-[1fr_auto] gap-4 py-1.5 text-sm">
      <div className="truncate text-slate-600">{name}</div>
      <div className="whitespace-nowrap font-mono text-slate-900">
        {model.ai_score.toFixed(2)} <span className="text-slate-400">→</span>{" "}
        {getModelVerdictText(model.predicted_class)}
      </div>
    </div>
  );
}

export function DetectorInputPanel({
  chunkCount,
  error,
  isLoading,
  onSubmit,
  setText,
  text,
  wordCount,
}: {
  chunkCount: number;
  error: string;
  isLoading: boolean;
  onSubmit: (event: React.FormEvent) => void;
  setText: (value: string) => void;
  text: string;
  wordCount: number;
}) {
  function pluralChunks(n: number) {
    if (n === 1) return "1 фрагмент";
    if (n >= 2 && n <= 4) return `${n} фрагменти`;
    return `${n} фрагментів`;
  }

  return (
    <section>
      <form onSubmit={onSubmit}>
        <Card padding="none" className="overflow-hidden">
          <div className="border-b border-slate-100 px-5 py-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-slate-700">Текст для аналізу</p>
                <p className="mt-0.5 text-xs text-slate-400">
                  {wordCount} слів
                  {chunkCount > 0 && ` · ${pluralChunks(chunkCount)}`}
                  {" · "}
                  {isLoading ? "обробка..." : "очікує запуску"}
                </p>
              </div>
              <Button type="submit" variant="primary" size="md" disabled={isLoading || wordCount === 0}>
                {isLoading ? "Аналіз..." : "Проаналізувати"}
              </Button>
            </div>
          </div>
          <textarea
            value={text}
            onChange={(event) => setText(event.target.value)}
            className="h-[calc(100vh-300px)] min-h-[280px] w-full resize-y bg-white px-5 py-5 text-[17px] leading-8 text-slate-900 outline-none placeholder:text-slate-300 focus:bg-white"
            placeholder="Вставте есе, статтю, відповідь або інший текст для перевірки..."
            required
          />
          <div className="border-t border-slate-100 px-5 py-2.5">
            <p className="text-xs text-slate-400">
              Довший текст дає стабільніший висновок. Рекомендовано від 100 слів.
            </p>
          </div>
        </Card>

        {error && (
          <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-800">
            {error}
          </div>
        )}
      </form>
    </section>
  );
}

export function VerdictPanel({
  exportMessage,
  onCopyJson,
  onDownloadJson,
  result,
}: {
  exportMessage: string;
  onCopyJson: () => void;
  onDownloadJson: () => void;
  result: AiDetectionResult | null;
}) {
  const score = result?.probability ?? 0.5;
  const accent = getVerdictAccent(result);

  return (
    <Card padding="lg">
      <SectionLabel as="div" className="mb-3">Вердикт</SectionLabel>

      <div
        className="text-5xl font-semibold leading-none tracking-[-0.04em]"
        style={{ color: accent }}
      >
        {getVerdictLabel(result)}
      </div>

      <p className="mt-3 text-base font-medium leading-6 text-slate-800">
        {getVerdictDescription(result)}
      </p>

      {getConfidenceText(result) && (
        <p className="mt-1 text-sm text-slate-400">{getConfidenceText(result)}</p>
      )}

      <Scale score={score} accent={accent} />

      {result?.warnings && result.warnings.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-2">
          {result.warnings.map((warning, index) => (
            <span
              key={index}
              className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs text-amber-700"
            >
              ⚠ {translateWarning(warning)}
            </span>
          ))}
        </div>
      )}

      <div className="mt-5 rounded-xl bg-slate-50 px-4 py-3">
        <p className="mb-1 text-xs font-medium text-slate-400">Пояснення</p>
        <p className="text-sm leading-6 text-slate-700">{getExplanation(result)}</p>
      </div>

      <div className="mt-5 border-t border-slate-100 pt-4">
        <SectionLabel as="div" className="mb-3">Експорт JSON</SectionLabel>
        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onCopyJson}
            disabled={!result}
            className="flex-1 justify-center"
          >
            Копіювати
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onDownloadJson}
            disabled={!result}
            className="flex-1 justify-center"
          >
            Завантажити
          </Button>
        </div>
        {exportMessage && <p className="mt-2 text-xs text-slate-500">{exportMessage}</p>}
      </div>
    </Card>
  );
}

export function TechnicalDetails({ result }: { result: AiDetectionResult | null }) {
  const [showTextSignals, setShowTextSignals] = useState(false);

  if (!result) {
    return (
      <Card padding="md" className="mt-4">
        <SectionLabel as="h3" className="mb-2">Модельний сигнал</SectionLabel>
        <p className="text-sm leading-6 text-slate-400">
          Дані RoBERTa, TF-IDF і фрагментного аналізу з&apos;являться після обробки.
        </p>
      </Card>
    );
  }

  return (
    <Card padding="md" className="mt-4">
      <SectionLabel as="h3" className="mb-3">Модельні сигнали</SectionLabel>

      {result.roberta && (
        <div className="mb-3">
          <p className="mb-1.5 text-[10px] font-medium uppercase tracking-widest text-slate-400">
            Трансформер
          </p>
          <TechnicalLine name="XLM-RoBERTa" model={result.roberta} />
        </div>
      )}

      {result.perModel && (
        <div className={result.roberta ? "border-t border-slate-100 pt-3" : ""}>
          <p className="mb-1.5 text-[10px] font-medium uppercase tracking-widest text-slate-400">
            Лексичний аналіз
          </p>
          <div className="divide-y divide-slate-100">
            {MODEL_ORDER.map((slug) => {
              const model = result.perModel?.[slug];
              if (!model) return null;
              return <TechnicalLine key={slug} name={MODEL_LABELS[slug] ?? slug} model={model} />;
            })}
          </div>
        </div>
      )}

      {result.analysis && (
        <div className="mt-3 border-t border-slate-100 pt-3 text-sm">
          <button
            type="button"
            onClick={() => setShowTextSignals((value) => !value)}
            className="text-xs font-medium text-teal-600 transition-colors hover:text-teal-700"
          >
            {showTextSignals ? "Сховати ознаки тексту ↑" : "Показати ознаки тексту ↓"}
          </button>

          {showTextSignals && (
            <div className="mt-3 space-y-2 leading-6">
              <div>
                <span className="text-xs text-slate-400">Сильні людські ознаки: </span>
                <span className="text-sm text-slate-700">
                  {formatSignalList(result.analysis.strong_human_signals_detected)}
                </span>
              </div>
              {result.analysis.weak_human_signals_detected.length > 0 && (
                <div>
                  <span className="text-xs text-slate-400">Слабкі ознаки: </span>
                  <span className="text-sm text-slate-700">
                    {formatSignalList(result.analysis.weak_human_signals_detected)}
                  </span>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </Card>
  );
}

export function ChunkSummary({ result }: { result: AiDetectionResult | null }) {
  const chunks = result?.chunks ?? [];
  if (chunks.length === 0) return null;

  return (
    <Card padding="md" className="mt-4">
      <SectionLabel as="h3" className="mb-3">Фрагменти</SectionLabel>
      <div className="mb-3 flex items-center gap-4 text-xs text-slate-400">
        <span className="flex items-center gap-1.5"><span className="h-1.5 w-3 rounded-full bg-red-400" />висока ймовірність</span>
        <span className="flex items-center gap-1.5"><span className="h-1.5 w-3 rounded-full bg-amber-400" />середня</span>
        <span className="flex items-center gap-1.5"><span className="h-1.5 w-3 rounded-full bg-green-400" />низька</span>
        <span className="ml-auto flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-amber-400" />розхід моделей</span>
      </div>
      <div className="space-y-1.5">
        {chunks.slice(0, 6).map((chunk) => {
          const pct = Math.round(chunk.ensemble * 100);
          const barColor = pct >= 70 ? "bg-red-400" : pct >= 45 ? "bg-amber-400" : "bg-green-400";
          const dotColor = chunk.disagreement ? "bg-amber-400" : "bg-slate-300";
          const dotTitle = chunk.disagreement ? "RoBERTa і TF-IDF розходяться" : "Моделі узгоджені";

          return (
            <div key={chunk.index} className="flex items-center gap-2 rounded-lg border border-slate-100 bg-slate-50 px-3 py-2.5">
              <span className="w-5 shrink-0 font-mono text-xs text-slate-400">{chunk.index + 1}</span>
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-200">
                <div className={`h-full rounded-full ${barColor}`} style={{ width: `${pct}%` }} />
              </div>
              <span className="w-8 text-right font-mono text-xs text-slate-500">{pct}%</span>
              <span className={`h-2 w-2 shrink-0 rounded-full ${dotColor}`} title={dotTitle} />
            </div>
          );
        })}
      </div>
    </Card>
  );
}
