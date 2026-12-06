"use client";

import type { AiDetectionResult, AiLabel } from "@core/types";

export type AiModelResult = NonNullable<AiDetectionResult["roberta"]>;

export const MODEL_ORDER = [
  "human_vs_gemini_generation",
  "human_vs_gpt_generation",
  "human_vs_gemini_paraphrase",
  "human_vs_gemini_humanized",
];

export const MODEL_LABELS: Record<string, string> = {
  human_vs_gemini_generation: "Gemini",
  human_vs_gpt_generation: "GPT",
  human_vs_gemini_paraphrase: "Перефразування",
  human_vs_gemini_humanized: "Гуманізований",
};

const HUMAN_SIGNAL_LABELS: Record<string, string> = {
  direct_quotes: "прямі цитати",
  narrative_progression: "послідовний розвиток подій",
  personal_perspective: "особиста перспектива",
  irregular_structure: "нерівномірна структура",
  concrete_details: "конкретні деталі",
  named_entities: "іменовані сутності",
};

export const VERDICT_COLORS = {
  ai: "#C94F4F",
  human: "#4F7A5A",
  uncertain: "#B0893B",
} satisfies Record<AiLabel, string>;

export function translateWarning(warning: string): string {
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

export function getWordCount(text: string) {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

export function buildExportPayload(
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

export function getExportFileName() {
  const timestamp = new Date().toISOString().replaceAll(":", "-");
  return `inspectra-ai-detection-${timestamp}.json`;
}

export function isShortText(result: AiDetectionResult | null) {
  return result?.textQuality === "short";
}

export function getVerdictAccent(result: AiDetectionResult | null) {
  if (!result || isShortText(result)) return "#94a3b8";
  return VERDICT_COLORS[result.label];
}

export function getVerdictLabel(result: AiDetectionResult | null) {
  if (!result) return "-";
  if (isShortText(result)) return "?";
  if (result.label === "ai") return "ШІ";
  if (result.label === "human") return "Людина";
  return "Невизначено";
}

export function getVerdictDescription(result: AiDetectionResult | null) {
  if (!result) return "Введіть текст і натисніть «Проаналізувати»";
  if (isShortText(result)) return "Текст занадто короткий для надійного висновку";
  if (result.label === "uncertain") return "Висновок потребує обережності";
  if (result.analysis?.verdict_subtype === "style_biased_human") {
    return "Ймовірно людський текст зі стильовим конфліктом";
  }
  return result.label === "ai" ? "Ймовірно згенерований ШІ" : "Ймовірно людський текст";
}

export function getConfidenceText(result: AiDetectionResult | null) {
  if (!result) return null;
  if (isShortText(result)) return "потрібно більше тексту";
  if (!result.confidence) return null;
  if (result.confidence >= 0.75) return "висока впевненість";
  if (result.confidence >= 0.55) return "середня впевненість";
  return "низька впевненість";
}

export function translateNote(note: string) {
  const normalizedNote = note.toLowerCase();
  if (normalizedNote.includes("uniformly high ai probability")) return "Рівномірно високий AI-сигнал у фрагментах може бути наслідком стильового зміщення моделі.";
  if (normalizedNote.includes("formal academic style")) return "Текст може нагадувати ШІ через формальний академічний стиль, а не через реальну генерацію.";
  if (normalizedNote.includes("transformer detects ai-like stylistic patterns")) return "Трансформер бачить AI-подібний стиль, але лексичні й структурні ознаки сильніше підтримують людське авторство.";
  if (normalizedNote.includes("generic academic")) return "Текст має узагальнену академічну форму і мало конкретних деталей, що підвищує ризик AI-класифікації.";
  if (normalizedNote.includes("named entities") && normalizedNote.includes("lacks strong")) return "Текст містить іменовані сутності, але бракує сильних людських ознак: особистої перспективи або конкретних деталей.";
  if (normalizedNote.includes("model disagreement")) return "Модельні сигнали розходяться після перевірки лексичних і структурних ознак.";
  if (normalizedNote.includes("chunk scores vary")) return "Оцінки між фрагментами помітно відрізняються, тому стабільність висновку нижча.";
  return note;
}

export function getExplanation(result: AiDetectionResult | null) {
  if (!result) return "Очікується порівняння трансформерного, лексичного і фрагментного сигналів.";
  const note = result.analysis?.notes?.[0];
  if (note) return translateNote(note);
  if (result.label === "ai") return "Текст має стабільні AI-подібні ознаки: узагальнену структуру, слабку конкретику і узгоджений модельний сигнал.";
  if (result.label === "human") return "Лексичні та структурні ознаки не підтримують версію про AI-генерацію на поточному порозі.";
  return "Моделі бачать різні типи сигналів, тому результат варто трактувати як аналітичну підказку, а не остаточний доказ.";
}

export function getModelVerdictText(label: AiLabel) {
  if (label === "ai") return "ШІ";
  if (label === "human") return "Людина";
  return "Невизначено";
}

export function formatSignalList(signals: string[]) {
  if (signals.length === 0) return "не виявлено";
  return signals.map((signal) => HUMAN_SIGNAL_LABELS[signal] ?? signal).join(", ");
}
