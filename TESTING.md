# TESTING.md

## What Exists

### Test Frameworks

| App | Framework | Config |
|-----|-----------|--------|
| `apps/server` | Jest + ts-jest | `apps/server/jest.config.js` |
| `apps/model` | pytest | `apps/model/tests/conftest.py` |
| `apps/client` | None | No test framework configured |

### Test Files Found

**apps/server/__tests__/** (Jest / TypeScript)
- `ml-service-adapter.test.ts` — tests the HTTP adapter between Express and the Python inference service (mocked fetch)
- `test-validator.test.ts` — tests pure validation functions for test/quiz creation
- `core-utils.test.ts` — tests pure utility functions in `/core/utils/`

**apps/model/tests/** (pytest / Python)
- `test_inference_api_pure.py` — 43 test functions across 11 test classes covering:
  `_detect_text_quality`, `_word_count`, `_calibrate_roberta_probability`,
  `_aggregate_global_score`, `_stability_indicator`, `_detect_uniform_ai_pattern`,
  `_style_meta_analysis`, `_detect_human_signals`, chunking, dynamic threshold,
  `_detect_generic_text_pattern`
- `conftest.py` — stubs all heavy model loading (RoBERTa/joblib/torch) so tests are fast

**apps/client/** — No tests configured. No jest/vitest setup. No test scripts in `package.json`.

---

## What Can Be Run

### Server (Jest)

```bash
cd apps/server
npx jest --no-coverage
# or with coverage:
npx jest --coverage
```

No database or external services required — all dependencies are mocked.

### Model (pytest)

Requires Python 3.13 with the project venv (`research/.venv`). On macOS:

```bash
cd apps/model
source ../../research/.venv/bin/activate
python -m pytest tests/test_inference_api_pure.py -v
```

On Linux: The project venv is symlinked to macOS Python 3.13 paths
(`/Library/Frameworks/...`) and will not resolve. The system Python 3.12
has a sklearn/joblib version conflict. Tests must be run from macOS or
inside a properly configured Python 3.13 environment.

### Client

No tests exist. No test runner is installed.

---

## Gaps

1. **Frontend (apps/client)** — zero test coverage; no framework configured.
2. **Integration tests** — no end-to-end tests covering the full request path
   (client → server → ML model → response).
3. **API route tests** — no tests for Express routes, auth middleware, or Prisma
   queries in `apps/server/src/`.
4. **Python model tests (env portability)** — pytest suite only runs on macOS
   due to venv symlinks; no CI-friendly pip `requirements-dev.txt` for the test env.
5. **Database layer** — no tests for Prisma schema or seed logic.
