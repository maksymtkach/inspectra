import type { AiDetectionResult } from "../../../../core/types";
import { MlServiceAdapter } from "./ml-service-adapter";

export class AiDetectionService {
  private readonly mlServiceAdapter: MlServiceAdapter;

  constructor() {
    this.mlServiceAdapter = new MlServiceAdapter();
  }

  async detectText(text: string): Promise<AiDetectionResult> {
    return this.mlServiceAdapter.detectText(text);
  }
}
