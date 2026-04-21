# ML Module Interface

This module is isolated from the frontend and backend.

## Contract

The ML module must expose the following detection interface:

```
detectText(text: string) → { probability: number, label: "human" | "ai" | "uncertain" }
```

The HTTP `/predict` response additionally exposes the thesis-oriented analysis:

```json
{
  "final_score": 0.0,
  "verdict": "AI | Human | Uncertain",
  "confidence": 0.0,
  "chunks": [
    {
      "text": "...",
      "roberta": 0.0,
      "tfidf": 0.0,
      "ensemble": 0.0,
      "disagreement": false
    }
  ],
  "analysis": {
    "variance": 0.0,
    "disagreement_ratio": 0.0,
    "notes": []
  }
}
```

Runtime defaults:

- Primary model: `outputs/v8/results/transformer_all_ai/final_model_ft/`
- Fallback model: `outputs/v8/results/transformer_all_ai/final_model/`
- RoBERTa aggregation: `mean_all_chunks`
- Decision threshold: `0.65`
- Chunking: sentence-aware chunks targeting 120-180 words, with sub-80-word fragments merged
- Calibration: RoBERTa probabilities are temperature-scaled when `ROBERTA_TEMPERATURE` is set, otherwise soft-clipped to `[0.05, 0.95]`
- TF-IDF fallback: `human_vs_all_ai` includes `gemini_generation`, `gpt_generation`, `gemini_paraphrase`, and `gemini_humanized`

## Integration Options

1. **HTTP API** — ML module runs as a service (see Dockerfile/compose.yml). Backend calls `POST /predict` with `{ text }`.
2. **Local function** — Import directly if ML is bundled with backend (not recommended for production).

## Current Setup

The ML module runs as a containerized service. The backend calls it via `MlServiceAdapter` at the URL configured in `ML_SERVICE_URL` env var (default: `http://localhost:8000`).

See `modules/backend/src/services/ml-service-adapter.ts` for the integration point.
