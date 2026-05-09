"use client";

import { useState, type FormEvent } from "react";
import { ApiClient } from "@/lib/api-client";
import type { AiDetectionResult, AiLabel } from "@core/types";

type AiModelResult = NonNullable<AiDetectionResult["roberta"]>;

const MODEL_ORDER = [
  "human_vs_all_ai",
  "human_vs_gemini_generation",
  "human_vs_gpt_generation",
  "human_vs_gemini_paraphrase",
  "human_vs_gemini_humanized",
];

const MODEL_LABELS: Record<string, string> = {
  human_vs_all_ai: "Широка TF-IDF модель",
  human_vs_gemini_generation: "Детектор Gemini",
  human_vs_gpt_generation: "Детектор GPT",
  human_vs_gemini_paraphrase: "Детектор перефразування",
  human_vs_gemini_humanized: "Детектор humanized-версій",
};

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
  if (!result || isShortText(result)) return "#777777";
  return VERDICT_COLORS[result.label];
}

function getVerdictLabel(result: AiDetectionResult | null) {
  if (!result) return "Готово";
  if (isShortText(result)) return "?";
  if (result.label === "ai") return "ШІ";
  if (result.label === "human") return "Людина";
  return "Невизначено";
}

function isShortText(result: AiDetectionResult | null) {
  return result?.textQuality === "short";
}

function getVerdictDescription(result: AiDetectionResult | null) {
  if (!result) return "Очікує текст для аналізу";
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
  if (!result) return "впевненість не обчислено";
  if (isShortText(result)) return "потрібно більше тексту";
  if (!result.confidence) return "впевненість не обчислено";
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
  const position = Math.max(1, Math.min(99, score * 100));
  const aiPercent = Math.round(score * 100);
  const humanPercent = 100 - aiPercent;

  return (
    <div className="mt-4">
      <div className="relative h-9">
        <div className="absolute left-0 right-0 top-4 border-t border-neutral-300" />
        <div
          className="absolute top-[9px] h-3.5 w-3.5 -translate-x-1/2 border border-white"
          style={{ left: `${position}%`, backgroundColor: accent }}
        />
        <div className="absolute left-0 top-6 font-mono text-[11px] text-neutral-500">
          Людина {humanPercent}%
        </div>
        <div className="absolute right-0 top-6 font-mono text-[11px] text-neutral-500">
          ШІ {aiPercent}%
        </div>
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
      <div className="truncate text-neutral-700">{name}</div>
      <div className="whitespace-nowrap font-mono text-neutral-950">
        {model.ai_score.toFixed(2)}{" "}
        <span className="text-neutral-400">-&gt;</span>{" "}
        {getModelVerdictText(model.predicted_class)}
      </div>
    </div>
  );
}

function TechnicalDetails({ result }: { result: AiDetectionResult | null }) {
  const [showTextSignals, setShowTextSignals] = useState(false);

  if (!result) {
    return (
      <div className="border-t border-neutral-200 pt-4">
        <h3 className="font-mono text-xs uppercase tracking-[0.16em] text-neutral-500">
          Модельний сигнал
        </h3>
        <p className="mt-2 text-sm leading-6 text-neutral-500">
          Дані RoBERTa, TF-IDF і фрагментного аналізу з'являться після обробки.
        </p>
      </div>
    );
  }

  return (
    <div className="border-t border-neutral-200 pt-4">
      <h3 className="font-mono text-xs uppercase tracking-[0.16em] text-neutral-500">
        Модельний сигнал
      </h3>

      <div className="mt-3">
        {result.roberta && (
          <TechnicalLine name="RoBERTa" model={result.roberta} />
        )}
        {result.perModel &&
          MODEL_ORDER.map((slug) => {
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

      {result.analysis && (
        <div className="mt-4 border-t border-neutral-200 pt-3 text-sm">
          <button
            type="button"
            onClick={() => setShowTextSignals((value) => !value)}
            className="font-mono text-xs uppercase tracking-[0.14em] text-neutral-500 underline decoration-neutral-300 underline-offset-4 hover:text-neutral-950"
          >
            {showTextSignals
              ? "сховати ознаки тексту"
              : "показати ознаки тексту"}
          </button>

          {showTextSignals && (
            <div className="mt-3 leading-6">
              <div className="text-neutral-500">сильні людські ознаки</div>
              <div className="text-neutral-900">
                {formatSignalList(
                  result.analysis.strong_human_signals_detected,
                )}
              </div>
              {result.analysis.weak_human_signals_detected.length > 0 && (
                <>
                  <div className="mt-2 text-neutral-500">слабкі ознаки</div>
                  <div className="text-neutral-900">
                    {formatSignalList(
                      result.analysis.weak_human_signals_detected,
                    )}
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function ChunkSummary({ result }: { result: AiDetectionResult | null }) {
  const chunks = result?.chunks ?? [];
  if (chunks.length === 0) return null;
  const isMultiChunk = chunks.length > 1;

  return (
    <div className="mt-5 border-t border-neutral-200 pt-4">
      <h3 className="font-mono text-xs uppercase tracking-[0.16em] text-neutral-500">
        Фрагменти
      </h3>
      <div className="mt-3 space-y-1.5">
        {chunks.slice(0, 6).map((chunk) => {
          const statusLabel = isMultiChunk
            ? chunk.disagreement
              ? "конфлікт моделей"
              : "узгоджено"
            : chunk.disagreement
              ? "RoBERTa ↔ TF-IDF розходяться"
              : null;

          return (
            <div
              key={chunk.index}
              className="grid grid-cols-[34px_1fr_auto] gap-3 text-xs leading-5"
            >
              <span className="font-mono text-neutral-400">
                {chunk.index + 1}
              </span>
              <span className="truncate text-neutral-600">
                {[statusLabel, ...chunk.style_notes.map(translateNote)]
                  .filter(Boolean)
                  .join("; ") || "—"}
              </span>
              <span className="font-mono text-neutral-950">
                {chunk.ensemble.toFixed(2)}
              </span>
            </div>
          );
        })}
      </div>
    </div>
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
    <main className="min-h-[calc(100vh-64px)] bg-[#fbfbfa] text-[#111111]">
      <div className="mx-auto max-w-6xl px-5 py-8 md:px-8 md:py-10 lg:px-10 lg:py-12">
        <header className="mb-8 md:mb-10">
          <div className="font-mono text-xs uppercase tracking-[0.18em] text-neutral-500">
            Inspectra / аналіз тексту
          </div>
          <h1 className="mt-2 text-3xl font-semibold tracking-[-0.03em] md:text-4xl">
            Аналіз походження тексту
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-7 text-neutral-600">
            Перевіряйте окремі тексти на ознаки ШІ-генерації й отримуйте
            зрозумілий висновок разом із технічними сигналами моделей.
          </p>
        </header>

        <div className="grid gap-8 min-[900px]:grid-cols-[minmax(0,1fr)_400px] min-[900px]:items-start">
          <section
            className={result ? "order-2 min-[900px]:order-1" : "order-1"}
          >
            <form onSubmit={handleDetect}>
              <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <label className="block font-mono text-xs uppercase tracking-[0.16em] text-neutral-500">
                    Текст
                  </label>
                  <div className="mt-2 font-mono text-xs text-neutral-500">
                    {wordCount} слів ·{" "}
                    {chunkCount > 0 ? pluralChunks(chunkCount) : "0 фрагментів"}{" "}
                    ·{" "}
                    {isLoading
                      ? "обробка"
                      : result
                        ? "аналіз завершено"
                        : "очікує запуску"}
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={isLoading || wordCount === 0}
                  className="w-fit border border-neutral-950 bg-neutral-950 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-neutral-800 disabled:cursor-not-allowed disabled:border-neutral-300 disabled:bg-transparent disabled:text-neutral-400"
                >
                  {isLoading ? "Аналіз триває" : "Проаналізувати"}
                </button>
              </div>
              <textarea
                value={text}
                onChange={(event) => setText(event.target.value)}
                className="h-[calc(100vh-250px)] min-h-[300px] w-full resize-y border-0 border-y border-neutral-300 bg-white/30 px-0 py-5 text-[17px] leading-8 text-neutral-950 outline-none placeholder:text-neutral-400 focus:border-neutral-900"
                placeholder="Вставте есе, статтю, відповідь або інший текст для перевірки."
                required
              />

              <div className="mt-3 border-b border-neutral-200 pb-3 font-mono text-xs text-neutral-500">
                Обробка виконується фрагментами; довший текст дає стабільніший
                висновок.
              </div>
            </form>

            {error && (
              <div className="mt-5 border-l-2 border-[#B0893B] pl-4 text-sm leading-6 text-neutral-700">
                {error}
              </div>
            )}
          </section>

          <aside
            className={
              result
                ? "order-1 min-[900px]:order-2 min-[900px]:sticky min-[900px]:top-5"
                : "order-2 min-[900px]:sticky min-[900px]:top-5"
            }
          >
            <section className="border-y border-neutral-300 py-5">
              <div className="font-mono text-xs uppercase tracking-[0.16em] text-neutral-500">
                Вердикт
              </div>
              <div
                className="mt-3 text-5xl font-semibold leading-none tracking-[-0.05em]"
                style={{ color: accent }}
              >
                {getVerdictLabel(result)}
              </div>
              <div className="mt-3 text-base leading-7 text-neutral-950">
                {getVerdictDescription(result)}
              </div>
              <div className="mt-1 text-sm text-neutral-500">
                {getConfidenceText(result)}
              </div>

              <Scale score={score} accent={accent} />

              {result?.warnings && result.warnings.length > 0 && (
                <div className="mt-4 space-y-1.5">
                  {result.warnings.map((warning, i) => (
                    <div
                      key={i}
                      className="border-l-2 border-[#B0893B] pl-3 font-mono text-[11px] leading-5 text-neutral-600"
                    >
                      {warning}
                    </div>
                  ))}
                </div>
              )}

              <div className="mt-4 border-t border-neutral-200 pt-3 text-sm leading-6 text-neutral-700">
                <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-neutral-500">
                  причина
                </span>
                <span className="mt-1 block">{getExplanation(result)}</span>
              </div>

              <div className="mt-4 border-t border-neutral-200 pt-4">
                <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-neutral-500">
                  json результат
                </div>
                <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                  <button
                    type="button"
                    onClick={() => void handleCopyJson()}
                    disabled={!result}
                    className="w-full border border-neutral-300 bg-white px-3 py-2 text-sm font-medium text-neutral-700 transition-colors hover:border-neutral-950 hover:text-neutral-950 disabled:cursor-not-allowed disabled:text-neutral-300 sm:w-auto"
                  >
                    Копіювати JSON
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadJson}
                    disabled={!result}
                    className="w-full border border-neutral-300 bg-white px-3 py-2 text-sm font-medium text-neutral-700 transition-colors hover:border-neutral-950 hover:text-neutral-950 disabled:cursor-not-allowed disabled:text-neutral-300 sm:w-auto"
                  >
                    Завантажити JSON
                  </button>
                </div>
                <p className="mt-2 text-sm leading-6 text-neutral-500">
                  Експорт містить вхідний текст, базову статистику і повний
                  технічний результат моделі.
                </p>
                {exportMessage && (
                  <p className="mt-2 text-sm leading-6 text-neutral-700">
                    {exportMessage}
                  </p>
                )}
              </div>
            </section>
            <TechnicalDetails result={result} />
            <ChunkSummary result={result} />
          </aside>
        </div>
      </div>
    </main>
  );
}
