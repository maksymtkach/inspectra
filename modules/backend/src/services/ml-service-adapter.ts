import type { AiDetectionResult } from "../../../../core/types";

interface MlPredictResponse {
  word_count: number;
  overall: {
    overall_ai_score: number;
    overall_label: "human" | "ai";
    likely_family: string | null;
  };
  predictions: Record<string, {
    ai_score: number;
    human_score: number;
    predicted_class: "human" | "ai";
    model_name: string;
  }>;
}

export class MlServiceAdapter {
  private readonly mlServiceUrl: string;

  constructor() {
    this.mlServiceUrl = process.env.ML_SERVICE_URL ?? "http://localhost:8000";
  }

  async detectText(text: string): Promise<AiDetectionResult> {
    try {
      const response = await fetch(`${this.mlServiceUrl}/predict`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
        signal: AbortSignal.timeout(10_000),
      });

      if (!response.ok) {
        throw new Error(`ML service returned ${response.status}`);
      }

      const data = (await response.json()) as MlPredictResponse;

      return {
        probability: data.overall.overall_ai_score,
        label: data.overall.overall_label,
      };
    } catch (error) {
      console.error("ML service unavailable:", error);
      // Graceful degradation — return neutral result when ML is unreachable
      return { probability: 0, label: "human" };
    }
  }
}
