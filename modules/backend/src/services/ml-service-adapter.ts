import type { AiDetectionResult } from "../../../../core/types";

// Adapter that wraps the ML module. Currently uses a stub.
// Replace the implementation here when the ML module exposes an HTTP endpoint
// or is importable as a local function.
export class MlServiceAdapter {
  private readonly mlServiceUrl: string;

  constructor() {
    this.mlServiceUrl = process.env.ML_SERVICE_URL ?? "http://localhost:8000";
  }

  async detectText(text: string): Promise<AiDetectionResult> {
    // TODO: call ML service at this.mlServiceUrl/detect
    // Stub response until ML service integration is complete
    return {
      probability: 0,
      label: "human",
    };
  }
}
