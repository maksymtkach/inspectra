# Додаток В. Лістинги ключових модулів системи Inspectra

---

## В.1 Тип результату аналізу тексту (core/types/ai-detection-result.ts)

```typescript
export type AiLabel = "human" | "ai" | "uncertain";

export interface AiDetectionResult {
  probability:    number;
  label:          AiLabel;
  confidence:     number | null;
  explanation:    string | null;
  likelyFamily:   string | null;
  perModel:       Record<string, AiModelResult> | null;
  roberta:        AiModelResult | null;
  warnings:       string[] | null;
  modelsConflict: boolean | null;
  textQuality:    string | null;
  chunks:         AiDetectionChunk[] | null;
  analysis:       AiDetectionAnalysis | null;
}

export interface AiDetectionChunk {
  index:        number;
  text:         string;
  word_count:   number;
  roberta:      number | null;
  tfidf:        number;
  ensemble:     number;
  disagreement: boolean;
  style_notes:  string[];
}

export interface AiDetectionAnalysis {
  raw_score:          number;
  adjusted_score:     number;
  threshold:          number;
  variance:           number;
  disagreement_ratio: number;
  stability:          "stable" | "moderate" | "unstable";
  style_bias_detected: boolean;
  strong_human_signals_detected: string[];
  notes:              string[];
}
```

---

## В.2 Ініціалізація серверної частини (apps/server/src/index.ts)

```typescript
import express from "express";
import cors   from "cors";
import { authRouter }       from "./routes/auth-router";
import { testsRouter }      from "./routes/tests-router";
import { detectorRouter }   from "./routes/detector-router";
import { flashcardsRouter } from "./routes/flashcards-router";

const app  = express();
const PORT = process.env.PORT ?? 3001;

app.use(cors());
app.use(express.json());

app.use("/auth",           authRouter);
app.use("/tests",          testsRouter);
app.use("/detector",       detectorRouter);
app.use("/flashcard-sets", flashcardsRouter);

app.listen(PORT, () => console.log(`Backend running on port ${PORT}`));
```

---

## В.3 Middleware авторизації (apps/server/src/middleware/auth-middleware.ts)

```typescript
import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { HTTP_STATUS, JWT_SECRET } from "../constants";

export interface AuthenticatedRequest extends Request {
  userId: string;
}

export function requireAuth(
  request: Request,
  response: Response,
  next: NextFunction,
): void {
  const authHeader = request.headers.authorization;

  if (!authHeader?.startsWith("Bearer ")) {
    response.status(HTTP_STATUS.UNAUTHORIZED).json({ error: "Authorization header required" });
    return;
  }

  try {
    const payload = jwt.verify(authHeader.slice(7), JWT_SECRET) as { userId: string };
    (request as AuthenticatedRequest).userId = payload.userId;
    next();
  } catch {
    response.status(HTTP_STATUS.UNAUTHORIZED).json({ error: "Invalid or expired token" });
  }
}
```

---

## В.4 Маршрут аналізу тексту (apps/server/src/routes/detector-router.ts)

```typescript
import { Router, Request, Response } from "express";
import { AiDetectionService } from "../services/ai-detection-service";

const router             = Router();
const aiDetectionService = new AiDetectionService();

router.post("/", async (request: Request, response: Response) => {
  const { text } = request.body;

  if (!text || typeof text !== "string" || !text.trim()) {
    response.status(400).json({ error: "text field is required and must not be empty" });
    return;
  }

  try {
    const result = await aiDetectionService.detectText(text);
    response.status(200).json(result);
  } catch {
    response.status(500).json({ error: "Detection failed" });
  }
});

export { router as detectorRouter };
```

---

## В.5 Адаптер взаємодії з ML-сервісом (apps/server/src/services/ml-service-adapter.ts)

```typescript
import type { AiDetectionResult } from "../../../../core/types";
import { AI_LABELS } from "../../../../core/constants";

function normalizeVerdict(
  verdict: string,
  fallback: string,
): AiDetectionResult["label"] {
  if (verdict === "AI") return AI_LABELS.AI;
  if (verdict === "Human" || verdict === "Human (style-biased)") return AI_LABELS.HUMAN;
  if (verdict === "Uncertain") return AI_LABELS.UNCERTAIN;
  return (verdict ?? fallback) as AiDetectionResult["label"];
}

function buildUnavailableResult(): AiDetectionResult {
  return {
    probability: 0, label: AI_LABELS.HUMAN,
    confidence: null, explanation: null, likelyFamily: null,
    perModel: null, roberta: null, warnings: null,
    modelsConflict: null, textQuality: null,
    chunkAnalysis: null, chunks: null, analysis: null,
  };
}

export class MlServiceAdapter {
  private readonly mlServiceUrl: string;

  constructor() {
    this.mlServiceUrl = process.env.ML_SERVICE_URL ?? "http://localhost:8000";
  }

  async detectText(text: string): Promise<AiDetectionResult> {
    try {
      const response = await fetch(`${this.mlServiceUrl}/predict`, {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({ text }),
        signal:  AbortSignal.timeout(30_000),
      });

      if (!response.ok) throw new Error(`ML service returned ${response.status}`);

      const data = await response.json();

      return {
        probability:  data.final_score ?? data.ensemble?.overall_ai_score,
        label:        normalizeVerdict(data.verdict, data.overall.overall_label),
        confidence:   data.confidence   ?? null,
        explanation:  data.explanation?.full_text ?? null,
        likelyFamily: data.likely_family_label    ?? null,
        perModel:     data.per_model    ?? null,
        roberta:      data.roberta      ?? null,
        warnings:     data.warnings     ?? null,
        modelsConflict: data.models_conflict ?? null,
        textQuality:  data.text_quality  ?? null,
        chunkAnalysis: data.chunk_analysis ?? null,
        chunks:       data.chunks        ?? null,
        analysis:     data.analysis      ?? null,
      };
    } catch (error) {
      console.error("ML service unavailable:", error);
      return buildUnavailableResult();
    }
  }
}
```

---

## В.6 Специфікації TF-IDF-моделей (apps/model/src/inference_api.py)

```python
# Ваги ансамблю та порогові значення
ROBERTA_WEIGHT           = 0.50
TFIDF_WEIGHT             = 0.50
AI_DECISION_THRESHOLD    = float(CFG.env("ML_AI_THRESHOLD",    "0.65") or "0.65")
HUMAN_DECISION_THRESHOLD = float(CFG.env("ML_HUMAN_THRESHOLD", "0.35") or "0.35")

@dataclass(frozen=True)
class TaskSpec:
    slug:            str
    description:     str
    positive_labels: tuple[str, ...]
    negative_label:  str = "human"
    model_name:      str = "LinearSVC"

TASK_SPECS: tuple[TaskSpec, ...] = (
    TaskSpec(
        slug="human_vs_gemini_generation",
        description="Базовий детектор: human vs Gemini generation",
        positive_labels=("gemini_generation",),
        model_name="LinearSVC",
    ),
    TaskSpec(
        slug="human_vs_gpt_generation",
        description="Базовий детектор: human vs GPT generation",
        positive_labels=("gpt_generation",),
        model_name="LinearSVC",
    ),
    TaskSpec(
        slug="human_vs_gemini_paraphrase",
        description="Базовий детектор: human vs Gemini paraphrase",
        positive_labels=("gemini_paraphrase",),
        model_name="LinearSVC",
    ),
    TaskSpec(
        slug="human_vs_all_ai",
        description="Широкий детектор: human vs усі ШІ-класи",
        positive_labels=(
            "gemini_generation", "gpt_generation",
            "gemini_paraphrase", "gemini_humanized",
        ),
        model_name="LinearSVC",
    ),
    TaskSpec(
        slug="human_vs_gemini_humanized",
        description="Стрес-тест: human vs Gemini humanized",
        positive_labels=("gemini_humanized",),
        model_name="LogReg",
    ),
)
```

---

## В.7 Об'єднання результатів TF-IDF та XLM-RoBERTa (apps/model/src/inference_api.py)

```python
def _aggregate_tfidf_ensemble(model_results: dict[str, Any]) -> float:
    all_ai_score  = float(model_results.get("human_vs_all_ai", {}).get("ai_score", 0.0))
    family_scores = [
        float(model_results[slug]["ai_score"])
        for slug in _FAMILY_SLUGS if slug in model_results
    ]
    if not family_scores:
        return round(all_ai_score, 6)
    family_mean = float(np.mean(family_scores))
    family_max  = float(max(family_scores))
    return round(0.50 * all_ai_score + 0.30 * family_mean + 0.20 * family_max, 6)


def _build_chunk_predictions(
    chunks: list[str],
) -> tuple[list[dict[str, Any]], dict[str, Any], dict[str, Any] | None]:
    chunk_predictions: list[dict[str, Any]] = []
    last_roberta_result: dict[str, Any] | None = None

    for index, chunk_text in enumerate(chunks):
        clean_chunk         = U.clean_text(chunk_text)
        tfidf_model_results = _predict_tfidf_models(clean_chunk)
        tfidf_score         = _aggregate_tfidf_ensemble(tfidf_model_results)

        roberta_result = _predict_roberta_chunk(chunk_text)
        roberta_score  = roberta_result["ai_score"] if roberta_result else None
        if roberta_result:
            last_roberta_result = roberta_result

        if roberta_score is None:
            ensemble_score = tfidf_score
            model_weights  = {"roberta": 0.0, "tfidf": 1.0}
            disagreement   = False
        else:
            disagreement   = abs(roberta_score - tfidf_score) > _DISAGREEMENT_THRESHOLD
            roberta_weight = ROBERTA_WEIGHT
            tfidf_weight   = 1.0 - roberta_weight
            ensemble_score = roberta_weight * roberta_score + tfidf_weight * tfidf_score
            model_weights  = {"roberta": roberta_weight, "tfidf": tfidf_weight}

        chunk_predictions.append({
            "index":         index,
            "text":          chunk_text,
            "word_count":    _word_count(chunk_text),
            "roberta":       round(float(roberta_score), 6) if roberta_score is not None else None,
            "tfidf":         round(float(tfidf_score), 6),
            "ensemble":      round(float(ensemble_score), 6),
            "disagreement":  disagreement,
            "model_weights": model_weights,
            "per_model":     tfidf_model_results,
        })

    full_text_models = _predict_tfidf_models(U.clean_text(" ".join(chunks)))
    return chunk_predictions, full_text_models, last_roberta_result
```

---

## В.8 Формування фінального вердикту (apps/model/src/inference_api.py)

```python
def _global_verdict(
    adjusted_score:       float,
    threshold:            float,
    variance:             float,
    disagreement_ratio:   float,
    style_bias_detected:  bool,
    tfidf_score:          float,
    strong_human_signals: list[str],
    uniform_ai_detected:  bool,
    roberta_score:        float | None,
) -> tuple[str, float, str]:
    stability            = _stability_indicator(variance, disagreement_ratio)
    has_strong_human     = len(strong_human_signals) > 0
    has_multi_strong     = len(strong_human_signals) >= 2
    high_disagreement    = disagreement_ratio >= _HIGH_DISAGREEMENT_RATIO
    low_tfidf            = tfidf_score < 0.30
    all_agree_ai         = roberta_score is not None and roberta_score > 0.70 and tfidf_score > 0.70
    roberta_confident_ai = roberta_score is not None and roberta_score > 0.70

    if all_agree_ai:
        return "AI", round(max(adjusted_score, threshold), 4), stability

    if adjusted_score < 0.30 and has_strong_human and not roberta_confident_ai:
        return "Human", round(1.0 - adjusted_score, 4), stability

    if low_tfidf and has_multi_strong and uniform_ai_detected and not roberta_confident_ai:
        return "Human (style-biased)", round(1.0 - adjusted_score, 4), stability

    if high_disagreement and low_tfidf and has_strong_human and not roberta_confident_ai:
        return "Human (style-biased)", round(1.0 - adjusted_score, 4), stability

    if adjusted_score > threshold and (not has_strong_human or roberta_confident_ai) and not style_bias_detected:
        return "AI", round(adjusted_score, 4), stability

    if high_disagreement:
        base = max(adjusted_score, 1.0 - adjusted_score)
        penalty = min(0.45, disagreement_ratio * 0.35 + min(variance / _HIGH_VARIANCE_THRESHOLD, 1.0) * 0.20)
        return "Uncertain", round(max(0.20, min(0.60, base - penalty)), 4), stability

    if adjusted_score > threshold and style_bias_detected:
        return "Uncertain", round(max(0.30, min(0.60, adjusted_score)), 4), stability

    if threshold - 0.10 <= adjusted_score <= threshold:
        return "Uncertain", round(max(0.25, 1.0 - abs(adjusted_score - 0.5) * 2.0), 4), stability

    return "Human", round(1.0 - adjusted_score, 4), stability
```

---

## В.9 Головна функція ансамблевого аналізу (apps/model/src/inference_api.py)

```python
def predict_ensemble(text: str) -> dict[str, Any]:
    """Chunk-first ensemble: calibrated XLM-RoBERTa + TF-IDF model family."""
    if not isinstance(text, str) or not text.strip():
        raise ValueError("Порожній текст не можна передати на inference.")

    normalized_text = _normalize_for_chunking(text)
    chunks          = _chunk_text(normalized_text)
    word_count      = _word_count(normalized_text)
    warnings: list[str] = []

    if word_count < _SHORT_TEXT_THRESHOLD:
        warnings.append(
            f"Текст короткий ({word_count} слів < {_SHORT_TEXT_THRESHOLD}). "
            "Результат менш надійний."
        )

    chunk_predictions, tfidf_results, _ = _build_chunk_predictions(chunks)
    chunk_scores       = [c["ensemble"] for c in chunk_predictions]
    aggregation        = _aggregate_global_score(chunk_scores)
    raw_final_score    = aggregation["score"]
    variance           = float(np.var(chunk_scores)) if len(chunk_scores) > 1 else 0.0
    disagreement_count = sum(1 for c in chunk_predictions if c["disagreement"])
    disagreement_ratio = disagreement_count / len(chunk_predictions) if chunk_predictions else 0.0
    tfidf_chunk_mean   = float(np.mean([c["tfidf"] for c in chunk_predictions]))
    roberta_scores     = [c["roberta"] for c in chunk_predictions if c["roberta"] is not None]
    threshold          = _dynamic_threshold(word_count, disagreement_ratio)

    style_analysis        = _style_meta_analysis(normalized_text)
    human_signal_analysis = _detect_human_signals(normalized_text)
    generic_pattern       = _detect_generic_text_pattern(normalized_text, style_analysis, human_signal_analysis)
    uniform_ai            = _detect_uniform_ai_pattern(roberta_scores)

    style_bias_detected = bool(uniform_ai["detected"] or style_analysis["notes"])
    roberta_mean        = float(np.mean(roberta_scores)) if roberta_scores else None
    human_penalty = (
        0.0
        if roberta_mean is not None and roberta_mean > 0.70
        else float(human_signal_analysis["penalty"])
    )
    adjusted_score = max(
        0.0,
        min(1.0, raw_final_score + float(generic_pattern["boost"]))
        - float(uniform_ai["penalty"])
        - human_penalty,
    )

    verdict, confidence, stability = _global_verdict(
        adjusted_score       = adjusted_score,
        threshold            = threshold,
        variance             = variance,
        disagreement_ratio   = disagreement_ratio,
        style_bias_detected  = style_bias_detected,
        tfidf_score          = tfidf_chunk_mean,
        strong_human_signals = human_signal_analysis["strong_signals"],
        uniform_ai_detected  = bool(uniform_ai["detected"]),
        roberta_score        = roberta_mean,
    )

    return {
        "final_score":     round(adjusted_score, 6),
        "raw_final_score": round(raw_final_score, 6),
        "verdict":         verdict,
        "confidence":      round(confidence, 4),
        "chunks":          chunk_predictions,
        "word_count":      word_count,
        "warnings":        warnings,
        "models_conflict": disagreement_ratio > 0,
        "ensemble": {
            "overall_ai_score": round(adjusted_score, 6),
            "threshold":        threshold,
            "sources": {
                "roberta": round(roberta_mean, 6) if roberta_mean is not None else None,
                "tfidf":   round(tfidf_chunk_mean, 6),
                "weights": {
                    "roberta": ROBERTA_WEIGHT if roberta_scores else 0.0,
                    "tfidf":   TFIDF_WEIGHT   if roberta_scores else 1.0,
                },
            },
        },
    }
```

---

## В.10 Доменна перехресна перевірка з Bootstrap CI (research/notebooks/3_experiments/18_DOMAIN_HOLDOUT.ipynb)

```python
from sklearn.pipeline import Pipeline
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import f1_score
import numpy as np
import ml_utils as U

MIN_DOMAIN_SAMPLES = 200
N_BOOTSTRAP        = 1000

df = U.load_jsonl(DATA_PATH)
df["clean_text"]   = df["text"].map(U.clean_text)
df["binary_label"] = (df["label"] != "human").astype(int)

valid_domains = (
    df["domain"].value_counts()[lambda s: s >= MIN_DOMAIN_SAMPLES].index.tolist()
)

holdout_results = []

for domain in valid_domains:
    train_df = df[df["domain"] != domain]
    test_df  = df[df["domain"] == domain]

    # Перевірка відсутності витоку між розбиттями
    overlap = set(train_df["source_id"].astype(str)) & set(test_df["source_id"].astype(str))
    assert len(overlap) == 0, f"source_id leak у домені '{domain}'"

    pipe = Pipeline([
        ("tfidf", U.build_tfidf_vectorizer()),
        ("clf",   LogisticRegression(max_iter=1000, C=1.0, solver="saga",
                                     n_jobs=-1, random_state=42)),
    ])
    pipe.fit(train_df["clean_text"].values, train_df["binary_label"].values)
    y_true = test_df["binary_label"].values
    y_pred = pipe.predict(test_df["clean_text"].values)

    holdout_results.append({
        "domain":  domain,
        "n_test":  len(test_df),
        "f1_text": f1_score(y_true, y_pred, zero_division=0),
        "_y_true": y_true,
        "_y_pred": y_pred,
    })


def bootstrap_f1_ci(y_true, y_pred, n_boot=N_BOOTSTRAP, seed=42):
    rng = np.random.default_rng(seed)
    scores = [
        f1_score(y_true[idx := rng.integers(0, len(y_true), len(y_true))],
                 y_pred[idx], zero_division=0)
        for _ in range(n_boot)
    ]
    return np.percentile(scores, [2.5, 97.5])


for row in holdout_results:
    ci_lo, ci_hi = bootstrap_f1_ci(row["_y_true"], row["_y_pred"])
    print(f"{row['domain']:<35} F1={row['f1_text']:.4f}  "
          f"95% CI=[{ci_lo:.4f}, {ci_hi:.4f}]")
```

---

## В.11 Навчання XLM-RoBERTa зі sliding-window inference (research/notebooks/4_transformers/21_TRANSFORMER_BASELINE.ipynb)

```python
import torch, numpy as np
from transformers import Trainer, TrainingArguments, EarlyStoppingCallback

MODEL_NAME   = "xlm-roberta-base"
MAX_LENGTH   = 512
BATCH_SIZE   = 8
GRAD_ACCUM   = 4       # ефективний batch = 32
LR           = 2e-5
EPOCHS       = 3
LABEL2ID     = {"human": 0, "ai": 1}
DEVICE       = torch.device("cuda" if torch.cuda.is_available() else "cpu")

# ── Зважений тренер: компенсація дисбалансу 1:3 ──────────────────────────────
class WeightedTrainer(Trainer):
    def __init__(self, *args, class_weights=None, **kwargs):
        super().__init__(*args, **kwargs)
        self._w = (torch.tensor(class_weights, dtype=torch.float).to(DEVICE)
                   if class_weights else None)

    def compute_loss(self, model, inputs, return_outputs=False, **kwargs):
        labels  = inputs.pop("labels")
        outputs = model(**inputs)
        loss = torch.nn.CrossEntropyLoss(weight=self._w)(
            outputs.logits.view(-1, model.config.num_labels), labels.view(-1)
        )
        return (loss, outputs) if return_outputs else loss


# ── Аугментація: випадкове вікно при навчанні ─────────────────────────────────
def tokenize_train_batch(examples):
    all_ids, all_masks, all_labels = [], [], []
    for text, label in zip(examples["text"], examples["labels"]):
        for _ in range(random.randint(2, 3)):
            ids  = tokenizer.encode(text, add_special_tokens=False)
            w    = MAX_LENGTH - 2
            if len(ids) > w:
                s = random.randint(0, len(ids) - w)
                ids = ids[s:s + w]
            seq  = [tokenizer.bos_token_id] + ids + [tokenizer.eos_token_id]
            pad  = MAX_LENGTH - len(seq)
            all_ids.append(seq + [tokenizer.pad_token_id] * pad)
            all_masks.append([1] * len(seq) + [0] * pad)
            all_labels.append(int(label))
    return {"input_ids": all_ids, "attention_mask": all_masks, "labels": all_labels}


# ── Sliding-window inference для довгих текстів ───────────────────────────────
STRIDE = 256

def sliding_window_predict(texts, mdl):
    mdl.eval()
    results = []
    for text in texts:
        ids    = tokenizer.encode(text, add_special_tokens=False)
        window = MAX_LENGTH - 2
        starts = list(range(0, max(1, len(ids) - window), STRIDE))
        if not starts or starts[-1] + window < len(ids):
            starts.append(max(0, len(ids) - window))
        probs = []
        for s in starts:
            chunk = [tokenizer.bos_token_id] + ids[s:s + window] + [tokenizer.eos_token_id]
            chunk = chunk[:MAX_LENGTH]
            pad   = MAX_LENGTH - len(chunk)
            inp   = {k: torch.tensor([[v] * MAX_LENGTH if k == "input_ids" else [1] * len(chunk) + [0] * pad],
                                     device=DEVICE)
                     for k, v in [("input_ids", 0), ("attention_mask", 0)]}
            inp["input_ids"][0]      = torch.tensor(chunk + [tokenizer.pad_token_id] * pad, device=DEVICE)
            inp["attention_mask"][0] = torch.tensor([1] * len(chunk) + [0] * pad, device=DEVICE)
            with torch.no_grad():
                p = torch.softmax(mdl(**inp).logits, dim=1)[0, LABEL2ID["ai"]].item()
            probs.append(p)
        # Агрегація: 0.7 × mean + 0.3 × max
        results.append(0.7 * float(np.mean(probs)) + 0.3 * float(np.max(probs)))
    return np.array(results)


# ── Навчання ─────────────────────────────────────────────────────────────────
n_human = int((df_train["binary_label"] == 0).sum())
n_ai    = int((df_train["binary_label"] == 1).sum())
total   = n_human + n_ai

trainer = WeightedTrainer(
    model           = model,
    args            = TrainingArguments(
        output_dir                  = str(TMP_DIR),
        num_train_epochs            = EPOCHS,
        per_device_train_batch_size = BATCH_SIZE,
        gradient_accumulation_steps = GRAD_ACCUM,
        learning_rate               = LR,
        weight_decay                = 0.01,
        warmup_ratio                = 0.1,
        fp16                        = DEVICE.type == "cuda",
        eval_strategy               = "epoch",
        save_strategy               = "epoch",
        load_best_model_at_end      = True,
        metric_for_best_model       = "f1",
        report_to                   = "none",
        seed                        = 42,
    ),
    train_dataset   = ds_train,
    eval_dataset    = ds_val,
    compute_metrics = compute_metrics,
    class_weights   = [total / (2 * n_human), total / (2 * n_ai)],
    callbacks       = [EarlyStoppingCallback(early_stopping_patience=2)],
)
trainer.train()
```
