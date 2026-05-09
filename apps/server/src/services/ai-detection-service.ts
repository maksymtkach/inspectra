import type { AiDetectionResult } from "../../../../core/types";
import { MlServiceAdapter } from "./ml-service-adapter";

/**
 * Application-level service for AI text detection.
 * Depends on MlServiceAdapter so callers are decoupled from the external ML API.
 */
export class AiDetectionService {
  private readonly adapter: MlServiceAdapter;

  constructor(adapter?: MlServiceAdapter) {
    this.adapter = adapter ?? new MlServiceAdapter();
  }

  detectText(text: string): Promise<AiDetectionResult> {
    return this.adapter.detectText(text);
  }
}
