export type AiLabel = "human" | "ai";

export interface AiDetectionResult {
  probability: number;
  label: AiLabel;
}

export interface DetectTextRequest {
  text: string;
}
