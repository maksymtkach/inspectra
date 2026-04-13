# ML Module Interface

This module is isolated from the frontend and backend.

## Contract

The ML module must expose the following detection interface:

```
detectText(text: string) → { probability: number, label: "human" | "ai" }
```

## Integration Options

1. **HTTP API** — ML module runs as a service (see Dockerfile/compose.yml). Backend calls `POST /detect` with `{ text }`.
2. **Local function** — Import directly if ML is bundled with backend (not recommended for production).

## Current Setup

The ML module runs as a containerized service. The backend calls it via `MlServiceAdapter` at the URL configured in `ML_SERVICE_URL` env var (default: `http://localhost:8000`).

See `modules/backend/src/services/ml-service-adapter.ts` for the integration point.
