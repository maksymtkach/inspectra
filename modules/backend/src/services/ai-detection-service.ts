import type { AiDetectionResult } from "../../../../core/types";
import { MlServiceAdapter } from "./ml-service-adapter";

// Service layer for AI detection. Using an adapter pattern here to allow
// swapping the ML provider (local model, external API, etc.) without
// changing detection logic in the rest of the codebase.
export class AiDetectionService {
  private readonly mlServiceAdapter: MlServiceAdapter;

  constructor() {
    this.mlServiceAdapter = new MlServiceAdapter();
  }

  async detectText(text: string): Promise<AiDetectionResult> {
    return this.mlServiceAdapter.detectText(text);
  }
}
