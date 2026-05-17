"use client";

import { useState, type FormEvent } from "react";
import { ApiClient } from "@/lib/api-client";
import { Button, Card, SectionLabel } from "@/components/ui";
import type { AiDetectionResult, AiLabel } from "@core/types";

type AiModelResult = NonNullable<AiDetectionResult["roberta"]>;

const MODEL_ORDER = [
  "human_vs_gemini_generation",
  "human_vs_gpt_generation",
  "human_vs_gemini_paraphrase",
  "human_vs_gemini_humanized",
];

const MODEL_LABELS: Record<string, string> = {
  human_vs_gemini_generation: "Gemini",
  human_vs_gpt_generation: "GPT",
  human_vs_gemini_paraphrase: "Перефразування",
  human_vs_gemini_humanized: "Гуманізований",
};

function translateWarning(warning: string): string {
  const w = warning.toLowerCase();
  if (w.includes("short_text") || w.includes("short text")) return "Текст короткий - результат менш надійний";
  if (w.includes("models_disagree") || w.includes("model disagreement")) return "Моделі розходяться у висновку";
  if (w.includes("chunk_variance_high") || w.includes("chunk scores vary")) return "Висока варіативність між фрагментами";
  if (w.includes("style_bias") || w.includes("style bias")) return "Виявлено стильове зміщення";
  if (w.includes("low_confidence") || w.includes("low confidence")) return "Низька впевненість моделі";
  if (w.includes("named_entities") || w.includes("named entities")) return "Виявлено іменовані сутності без особистих ознак";
  if (w.includes("generic") || w.includes("academic")) return "Узагальнений академічний стиль";
  if (w.includes("unstable")) return "Нестабільний результат";
  return warning;
}

const HUMAN_SIGNAL_LABELS: Record<string, string> = {
  direct_quotes: "прямі цитати",
  narrative_progression: "послідовний розвиток подій",
  personal_perspective: "особиста перспектива",
  irregular_structure: "нерівномірна структура",
  concrete_details: "конкретні деталі",
  named_entities: "іменовані сутності",
};

const VERDICT_COLORS = {
  ai: "#C94F4F",
  human: "#4F7A5A",
  uncertain: "#B0893B",
} satisfies Record<AiLabel, string>;

function getWordCount(text: string) {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

function buildExportPayload(
  text: string,
  result: AiDetectionResult,
  wordCount: number,
  chunkCount: number
) {
  return {
    exportedAt: new Date().toISOString(),
    input: {
      text,
      wordCount,
      charCount: text.length,
      chunkCount,
    },
    verdict: {
      label: result.label,
      probability: result.probability,
      confidence: result.confidence,
      textQuality: result.textQuality,
      explanation: result.explanation,
      modelsConflict: result.modelsConflict,
      warnings: result.warnings,
    },
    result,
  };
}

function getExportFileName() {
  const timestamp = new Date().toISOString().replaceAll(":", "-");
  return `inspectra-ai-detection-${timestamp}.json`;
}

function getVerdictAccent(result: AiDetectionResult | null) {
  if (!result || isShortText(result)) return "#94a3b8";
  return VERDICT_COLORS[result.label];
}

function getVerdictLabel(result: AiDetectionResult | null) {
  if (!result) return "-";
  if (isShortText(result)) return "?";
  if (result.label === "ai") return "ШІ";
  if (result.label === "human") return "Людина";
  return "Невизначено";
}

function isShortText(result: AiDetectionResult | null) {
  return result?.textQuality === "short";
}

function getVerdictDescription(result: AiDetectionResult | null) {
  if (!result) return "Введіть текст і натисніть «Проаналізувати»";
  if (isShortText(result))
    return "Текст занадто короткий для надійного висновку";
  if (result.label === "uncertain") return "Висновок потребує обережності";
  if (result.analysis?.verdict_subtype === "style_biased_human") {
    return "Ймовірно людський текст зі стильовим конфліктом";
  }
  return result.label === "ai"
    ? "Ймовірно згенерований ШІ"
    : "Ймовірно людський текст";
}

function getConfidenceText(result: AiDetectionResult | null) {
  if (!result) return null;
  if (isShortText(result)) return "потрібно більше тексту";
  if (!result.confidence) return null;
  if (result.confidence >= 0.75) return "висока впевненість";
  if (result.confidence >= 0.55) return "середня впевненість";
  return "низька впевненість";
}

function translateNote(note: string) {
  const normalizedNote = note.toLowerCase();

  if (normalizedNote.includes("uniformly high ai probability")) {
    return "Рівномірно високий AI-сигнал у фрагментах може бути наслідком стильового зміщення моделі.";
  }
  if (normalizedNote.includes("formal academic style")) {
    return "Текст може нагадувати ШІ через формальний академічний стиль, а не через реальну генерацію.";
  }
  if (
    normalizedNote.includes("transformer detects ai-like stylistic patterns")
  ) {
    return "Трансформер бачить AI-подібний стиль, але лексичні й структурні ознаки сильніше підтримують людське авторство.";
  }
  if (normalizedNote.includes("generic academic")) {
    return "Текст має узагальнену академічну форму і мало конкретних деталей, що підвищує ризик AI-класифікації.";
  }
  if (
    normalizedNote.includes("named entities") &&
    normalizedNote.includes("lacks strong")
  ) {
    return "Текст містить іменовані сутності, але бракує сильних людських ознак: особистої перспективи або конкретних деталей.";
  }
  if (normalizedNote.includes("model disagreement")) {
    return "Модельні сигнали розходяться після перевірки лексичних і структурних ознак.";
  }
  if (normalizedNote.includes("chunk scores vary")) {
    return "Оцінки між фрагментами помітно відрізняються, тому стабільність висновку нижча.";
  }

  return note;
}

function getExplanation(result: AiDetectionResult | null) {
  if (!result) {
    return "Очікується порівняння трансформерного, лексичного і фрагментного сигналів.";
  }

  const note = result.analysis?.notes?.[0];
  if (note) return translateNote(note);

  if (result.label === "ai") {
    return "Текст має стабільні AI-подібні ознаки: узагальнену структуру, слабку конкретику і узгоджений модельний сигнал.";
  }

  if (result.label === "human") {
    return "Лексичні та структурні ознаки не підтримують версію про AI-генерацію на поточному порозі.";
  }

  return "Моделі бачать різні типи сигналів, тому результат варто трактувати як аналітичну підказку, а не остаточний доказ.";
}

function getModelVerdictText(label: AiLabel) {
  if (label === "ai") return "ШІ";
  if (label === "human") return "Людина";
  return "Невизначено";
}

function formatSignalList(signals: string[]) {
  if (signals.length === 0) return "не виявлено";
  return signals
    .map((signal) => HUMAN_SIGNAL_LABELS[signal] ?? signal)
    .join(", ");
}

function Scale({ score, accent }: { score: number; accent: string }) {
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

function TechnicalLine({
  name,
  model,
}: {
  name: string;
  model: AiModelResult;
}) {
  return (
    <div className="grid grid-cols-[1fr_auto] gap-4 py-1.5 text-sm">
      <div className="truncate text-slate-600">{name}</div>
      <div className="whitespace-nowrap font-mono text-slate-900">
        {model.ai_score.toFixed(2)}{" "}
        <span className="text-slate-400">→</span>{" "}
        {getModelVerdictText(model.predicted_class)}
      </div>
    </div>
  );
}

function TechnicalDetails({ result }: { result: AiDetectionResult | null }) {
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
              return (
                <TechnicalLine
                  key={slug}
                  name={MODEL_LABELS[slug] ?? slug}
                  model={model}
                />
              );
            })}
          </div>
        </div>
      )}

      {result.analysis && (
        <div className="mt-3 border-t border-slate-100 pt-3 text-sm">
          <button
            type="button"
            onClick={() => setShowTextSignals((value) => !value)}
            className="text-xs font-medium text-teal-600 hover:text-teal-700 transition-colors"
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

function ChunkSummary({ result }: { result: AiDetectionResult | null }) {
  const chunks = result?.chunks ?? [];
  if (chunks.length === 0) return null;
  const isMultiChunk = chunks.length > 1;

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
          const dotTitle = chunk.disagreement
            ? "RoBERTa і TF-IDF розходяться"
            : "Моделі узгоджені";

          return (
            <div key={chunk.index} className="flex items-center gap-2 rounded-lg border border-slate-100 bg-slate-50 px-3 py-2.5">
              <span className="w-5 shrink-0 font-mono text-xs text-slate-400">{chunk.index + 1}</span>
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-200">
                <div className={`h-full rounded-full ${barColor}`} style={{ width: `${pct}%` }} />
              </div>
              <span className="w-8 text-right font-mono text-xs text-slate-500">{pct}%</span>
              <span
                className={`h-2 w-2 shrink-0 rounded-full ${dotColor}`}
                title={dotTitle}
              />
            </div>
          );
        })}
      </div>
    </Card>
  );
}

export default function DetectorPage() {
  const [text, setText] = useState("");
  const [result, setResult] = useState<AiDetectionResult | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [exportMessage, setExportMessage] = useState("");

  async function handleDetect(event: FormEvent) {
    event.preventDefault();
    setError("");
    setResult(null);
    setIsLoading(true);

    try {
      const detection = await ApiClient.detector.detectText(text);
      setResult(detection);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Не вдалося виконати аналіз",
      );
    } finally {
      setIsLoading(false);
    }
  }

  const wordCount = getWordCount(text);
  const score = result?.probability ?? 0.5;
  const chunkCount =
    result?.analysis?.chunk_count ?? result?.chunks?.length ?? 0;
  const accent = getVerdictAccent(result);
  const exportPayload =
    result ? buildExportPayload(text, result, wordCount, chunkCount) : null;
  const exportJson = exportPayload
    ? JSON.stringify(exportPayload, null, 2)
    : "";

  function pluralChunks(n: number) {
    if (n === 1) return "1 фрагмент";
    if (n >= 2 && n <= 4) return `${n} фрагменти`;
    return `${n} фрагментів`;
  }

  async function handleCopyJson() {
    if (!exportJson) return;
    await navigator.clipboard.writeText(exportJson);
    setExportMessage("JSON результат скопійовано в буфер.");
  }

  function handleDownloadJson() {
    if (!exportJson) return;
    const blob = new Blob([exportJson], { type: "application/json" });
    const objectUrl = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = objectUrl;
    anchor.download = getExportFileName();
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(objectUrl);
    setExportMessage("JSON результат збережено у файл.");
  }

  return (
    <main>
      <div className="page-shell">
        <header className="mb-8 md:mb-10">
          <SectionLabel as="div" className="mb-1">Inspectra / аналіз тексту</SectionLabel>
          <h1 className="page-title">Детектор ШІ-тексту</h1>
          <p className="page-intro">
            Перевіряйте тексти на ознаки ШІ-генерації й отримуйте зрозумілий висновок разом із технічними сигналами моделей.
          </p>
        </header>

        <div className="grid gap-6 min-[900px]:grid-cols-[minmax(0,1fr)_380px] min-[900px]:items-start">
          {/* Input section */}
          <section className={result ? "order-2 min-[900px]:order-1" : "order-1"}>
            <form onSubmit={handleDetect}>
              <Card padding="none" className="overflow-hidden">
                <div className="border-b border-slate-100 px-5 py-4">
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <p className="text-sm font-medium text-slate-700">Текст для аналізу</p>
                      <p className="mt-0.5 text-xs text-slate-400">
                        {wordCount} слів
                        {chunkCount > 0 && ` · ${pluralChunks(chunkCount)}`}
                        {" · "}
                        {isLoading ? "обробка..." : result ? "аналіз завершено" : "очікує запуску"}
                      </p>
                    </div>
                    <Button
                      type="submit"
                      variant="primary"
                      size="md"
                      disabled={isLoading || wordCount === 0}
                    >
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

          {/* Result aside */}
          <aside
            className={
              result
                ? "order-1 min-[900px]:order-2 min-[900px]:sticky min-[900px]:top-5"
                : "order-2 min-[900px]:sticky min-[900px]:top-5"
            }
          >
            {/* Verdict card */}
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
                  {result.warnings.map((warning, i) => (
                    <span
                      key={i}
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

              {/* Export */}
              <div className="mt-5 border-t border-slate-100 pt-4">
                <SectionLabel as="div" className="mb-3">Експорт JSON</SectionLabel>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => void handleCopyJson()}
                    disabled={!result}
                    className="flex-1 justify-center"
                  >
                    Копіювати
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleDownloadJson}
                    disabled={!result}
                    className="flex-1 justify-center"
                  >
                    Завантажити
                  </Button>
                </div>
                {exportMessage && (
                  <p className="mt-2 text-xs text-slate-500">{exportMessage}</p>
                )}
              </div>
            </Card>

            <TechnicalDetails result={result} />
            <ChunkSummary result={result} />
          </aside>
        </div>
      </div>
    </main>
  );
}
