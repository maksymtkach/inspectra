import type { AiDetectionResult } from "../../../../core/types";
import { AI_LABELS } from "../../../../core/constants";
import { requireEnv } from "../lib/env";

/** ML service response shape (vendor API contract) */
interface MlEnsembleResponse {
  final_score?: number;
  text_length: number;
  word_count: number;
  verdict: "AI" | "Human" | "Human (style-biased)" | "Uncertain" | "human" | "ai";
  confidence: number;
  warnings: string[] | null;
  models_conflict: boolean | null;
  text_quality: string | null;
  overall: { overall_ai_score: number; overall_label: "human" | "ai"; likely_family: string | null };
  ensemble: {
    overall_ai_score: number;
    threshold?: number;
    sources: { roberta: number | null; tfidf: number; weights: { roberta: number; tfidf: number } };
  };
  likely_family: string | null;
  likely_family_label: string | null;
  attribution: { toward_ai: [string, number][]; toward_human: [string, number][] };
  chunk_analysis: {
    chunk_count: number;
    chunk_scores: number[];
    chunk_max: number;
    chunk_mean: number;
    suspicious_chunks: number[];
  } | null;
  explanation: {
    verdict_text: string;
    family_text: string;
    signal_text: string;
    model_text: string;
    word_text: string;
    full_text: string;
  };
  per_model: Record<string, { ai_score: number; human_score: number; predicted_class: "human" | "ai"; model_name: string }>;
  roberta: {
    ai_score: number; human_score: number; predicted_class: "human" | "ai";
    threshold?: number; aggregation?: string; model_variant?: string; model_dir?: string;
    n_chunks?: number; n_tokens?: number; chunk_scores?: number[]; chunk_mean?: number;
    chunk_max?: number; ai_ratio?: number;
  } | null;
  chunks?: Array<{
    index: number; text: string; word_count: number; roberta: number | null;
    roberta_raw: number | null; tfidf: number; ensemble: number; disagreement: boolean; style_notes: string[];
  }>;
  analysis?: {
    raw_score: number; adjusted_score: number; threshold: number;
    aggregation: { mean: number; max: number; ai_ratio: number; score: number };
    tfidf_mean: number; variance: number; disagreement_ratio: number; disagreement_count: number;
    chunk_count: number; stability: "stable" | "moderate" | "unstable"; style_bias_detected: boolean;
    verdict_subtype: "style_biased_human" | null; uniform_ai_pattern: boolean;
    human_signals_detected: string[]; strong_human_signals_detected: string[];
    weak_human_signals_detected: string[]; uniform_ai_pattern_details?: unknown;
    human_signal_details?: unknown; generic_text_pattern?: unknown; notes: string[];
    top_chunks: { most_human_like: unknown[]; most_ai_like: unknown[] };
  };
}

/** Maps ML service verdict strings to the normalised AiLabel values */
function normalizeVerdict(verdict: MlEnsembleResponse["verdict"], fallback: string): AiDetectionResult["label"] {
  if (verdict === "AI") return AI_LABELS.AI;
  if (verdict === "Human" || verdict === "Human (style-biased)") return AI_LABELS.HUMAN;
  if (verdict === "Uncertain") return AI_LABELS.UNCERTAIN;
  return (verdict ?? fallback) as AiDetectionResult["label"];
}

/** Returns a safe fallback result when the ML service is unreachable */
function buildUnavailableResult(): AiDetectionResult {
  return {
    probability: 0,
    label: AI_LABELS.HUMAN,
    confidence: null, explanation: null, likelyFamily: null, attribution: null,
    perModel: null, roberta: null, warnings: null, modelsConflict: null,
    textQuality: null, chunkAnalysis: null, chunks: null, analysis: null,
  };
}

/** Adapter that converts the external ML service API into the internal AiDetectionResult type */
export class MlServiceAdapter {
  private readonly mlServiceUrl: string;

  constructor() {
    this.mlServiceUrl = requireEnv("ML_SERVICE_URL");
  }

  async detectText(text: string): Promise<AiDetectionResult> {
    try {
      const response = await fetch(`${this.mlServiceUrl}/predict`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
        signal: AbortSignal.timeout(30_000),
      });

      if (!response.ok) throw new Error(`ML service returned ${response.status}`);

      const data = (await response.json()) as MlEnsembleResponse;

      return {
        probability: data.final_score ?? data.ensemble?.overall_ai_score ?? data.overall.overall_ai_score,
        label: normalizeVerdict(data.verdict, data.overall.overall_label),
        confidence: data.confidence ?? null,
        explanation: data.explanation?.full_text ?? null,
        likelyFamily: data.likely_family_label ?? null,
        attribution: data.attribution ?? null,
        perModel: data.per_model ?? null,
        roberta: data.roberta ?? null,
        warnings: data.warnings ?? null,
        modelsConflict: data.models_conflict ?? null,
        textQuality: data.text_quality ?? null,
        chunkAnalysis: data.chunk_analysis ?? null,
        chunks: data.chunks ?? null,
        analysis: data.analysis ?? null,
      };
    } catch (error) {
      console.error("ML service unavailable:", error);
      return buildUnavailableResult();
    }
  }
}
