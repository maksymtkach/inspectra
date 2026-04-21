export type AiLabel = "human" | "ai" | "uncertain";

export interface AiDetectionAttribution {
  toward_ai: [string, number][];
  toward_human: [string, number][];
}

export interface AiModelResult {
  ai_score: number;
  human_score: number;
  predicted_class: AiLabel;
  model_name?: string;
  threshold?: number;
  aggregation?: string;
  model_variant?: string;
  model_dir?: string;
  n_chunks?: number;
  n_tokens?: number;
  chunk_scores?: number[];
  chunk_mean?: number;
  chunk_max?: number;
  ai_ratio?: number;
}

export interface AiChunkAnalysis {
  chunk_count: number;
  chunk_scores: number[];
  chunk_max: number;
  chunk_mean: number;
  suspicious_chunks: number[];
}

export interface AiDetectionChunk {
  index: number;
  text: string;
  word_count: number;
  roberta: number | null;
  roberta_raw: number | null;
  tfidf: number;
  ensemble: number;
  disagreement: boolean;
  style_notes: string[];
}

export interface AiDetectionAnalysis {
  raw_score: number;
  adjusted_score: number;
  threshold: number;
  aggregation: {
    mean: number;
    max: number;
    ai_ratio: number;
    score: number;
  };
  tfidf_mean: number;
  variance: number;
  disagreement_ratio: number;
  disagreement_count: number;
  chunk_count: number;
  stability: "stable" | "moderate" | "unstable";
  style_bias_detected: boolean;
  verdict_subtype: "style_biased_human" | null;
  uniform_ai_pattern: boolean;
  human_signals_detected: string[];
  strong_human_signals_detected: string[];
  weak_human_signals_detected: string[];
  uniform_ai_pattern_details?: unknown;
  human_signal_details?: unknown;
  generic_text_pattern?: unknown;
  notes: string[];
  top_chunks: {
    most_human_like: unknown[];
    most_ai_like: unknown[];
  };
}

export interface AiDetectionResult {
  probability: number;
  label: AiLabel;
  confidence: number | null;
  explanation: string | null;
  likelyFamily: string | null;
  attribution: AiDetectionAttribution | null;
  perModel: Record<string, AiModelResult> | null;
  roberta: AiModelResult | null;
  warnings: string[] | null;
  modelsConflict: boolean | null;
  textQuality: string | null;
  chunkAnalysis: AiChunkAnalysis | null;
  chunks: AiDetectionChunk[] | null;
  analysis: AiDetectionAnalysis | null;
}

export interface DetectTextRequest {
  text: string;
}
