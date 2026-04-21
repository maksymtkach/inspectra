"""
roberta_inference.py
Inference шар для XLM-RoBERTa-base AI-detection моделі.
Lazy singleton — модель завантажується один раз при першому виклику.
"""
from __future__ import annotations

import sys
from pathlib import Path
from typing import Any

import project_config as CFG

# Імпортуємо robust_normalize з ml_utils (той самий src/ в sys.path)
try:
    from ml_utils import robust_normalize as _normalize
except ImportError:
    def _normalize(text: str) -> str:  # type: ignore[misc]
        return text

_MODEL = None
_TOKENIZER = None
_DEVICE = None
_LOAD_ATTEMPTED = False
_LOAD_ERROR: str | None = None
_MODEL_DIR: Path | None = None

DEFAULT_MAX_LENGTH = int(CFG.env("ROBERTA_MAX_LENGTH", "512") or "512")
DEFAULT_STRIDE = int(CFG.env("ROBERTA_STRIDE", "256") or "256")
AI_THRESHOLD = float(
    CFG.env("ROBERTA_AI_THRESHOLD", CFG.env("ML_AI_THRESHOLD", "0.65")) or "0.65"
)
AGGREGATION = CFG.env("ROBERTA_AGGREGATION", "mean_all_chunks") or "mean_all_chunks"


def _model_dir() -> Path:
    explicit_model_dir = CFG.env("ROBERTA_MODEL_DIR")
    if explicit_model_dir:
        return CFG.resolve_path(explicit_model_dir)

    runtime = CFG.runtime_paths()
    transformer_dir = Path(runtime["results_dir"]) / "transformer_all_ai"
    fine_tuned_dir = transformer_dir / "final_model_ft"
    base_dir = transformer_dir / "final_model"

    prefer_fine_tuned = (
        CFG.env("ROBERTA_PREFER_FINE_TUNED", "true") or "true"
    ).lower() not in {"0", "false", "no"}

    if prefer_fine_tuned and fine_tuned_dir.exists():
        return fine_tuned_dir
    return base_dir


def _model_variant(path: Path) -> str:
    return "fine_tuned" if path.name == "final_model_ft" else "base"


def _load_model() -> None:
    global _MODEL, _TOKENIZER, _DEVICE, _LOAD_ATTEMPTED, _LOAD_ERROR, _MODEL_DIR

    if _LOAD_ATTEMPTED:
        return
    _LOAD_ATTEMPTED = True

    model_dir = _model_dir()
    _MODEL_DIR = model_dir
    print(f"[RoBERTa] Шукаю модель у: {model_dir}", flush=True)

    if not model_dir.exists():
        _LOAD_ERROR = f"Директорія не знайдена: {model_dir}"
        print(f"[RoBERTa] ПОМИЛКА: {_LOAD_ERROR}", flush=True)
        return

    try:
        import torch
    except ImportError:
        _LOAD_ERROR = "torch не встановлений"
        print(f"[RoBERTa] ПОМИЛКА: {_LOAD_ERROR}", flush=True)
        return

    try:
        from transformers import AutoModelForSequenceClassification, AutoTokenizer
    except ImportError:
        _LOAD_ERROR = "transformers не встановлений"
        print(f"[RoBERTa] ПОМИЛКА: {_LOAD_ERROR}", flush=True)
        return

    try:
        _DEVICE = "cuda" if torch.cuda.is_available() else "cpu"
        print(f"[RoBERTa] Завантажую на {_DEVICE}...", flush=True)

        _TOKENIZER = AutoTokenizer.from_pretrained(str(model_dir))
        _MODEL = AutoModelForSequenceClassification.from_pretrained(str(model_dir))
        _MODEL.to(_DEVICE)
        _MODEL.eval()

        print(f"[RoBERTa] Завантажено успішно ({_DEVICE})", flush=True)

    except Exception as exc:
        _LOAD_ERROR = str(exc)
        _MODEL = None
        _TOKENIZER = None
        print(f"[RoBERTa] ПОМИЛКА при завантаженні: {exc}", flush=True)


def is_available() -> bool:
    _load_model()
    return _MODEL is not None


def load_error() -> str | None:
    return _LOAD_ERROR


def model_info() -> dict[str, Any]:
    _load_model()
    return {
        "available": _MODEL is not None,
        "error": _LOAD_ERROR,
        "model_dir": str(_MODEL_DIR) if _MODEL_DIR else str(_model_dir()),
        "model_variant": _model_variant(_MODEL_DIR or _model_dir()),
        "threshold": AI_THRESHOLD,
        "aggregation": AGGREGATION,
        "max_length": DEFAULT_MAX_LENGTH,
        "stride": DEFAULT_STRIDE,
    }


def _make_chunks(text: str, max_length: int, stride: int) -> tuple[list[dict[str, list[int]]], int]:
    enc = _TOKENIZER(text, add_special_tokens=False, return_attention_mask=False)
    token_ids = enc["input_ids"]
    effective_length = max_length - 2
    chunks: list[dict[str, list[int]]] = []

    for start in range(0, max(len(token_ids), 1), stride):
        chunk = token_ids[start : start + effective_length]
        full = [_TOKENIZER.cls_token_id] + chunk + [_TOKENIZER.sep_token_id]
        padding = max_length - len(full)
        chunks.append(
            {
                "input_ids": full + [_TOKENIZER.pad_token_id] * padding,
                "attention_mask": [1] * len(full) + [0] * padding,
            }
        )
        if start + effective_length >= len(token_ids):
            break

    return chunks, len(token_ids)


def _aggregate_scores(scores: list[float]) -> float:
    if not scores:
        return 0.0

    if AGGREGATION == "hybrid_0.7_mean_0.3_max":
        return 0.7 * float(sum(scores) / len(scores)) + 0.3 * max(scores)

    if AGGREGATION == "max_chunk":
        return max(scores)

    return float(sum(scores) / len(scores))


def predict(
    text: str,
    max_length: int = DEFAULT_MAX_LENGTH,
    stride: int = DEFAULT_STRIDE,
    threshold: float = AI_THRESHOLD,
) -> dict[str, Any]:
    """
    Повертає {"ai_score": float, "human_score": float, "predicted_class": str}.
    label2id у моделі: {"human": 0, "ai": 1}
    """
    _load_model()
    if _MODEL is None:
        raise RuntimeError(f"XLM-RoBERTa недоступна: {_LOAD_ERROR or 'невідома причина'}")

    import torch

    text = _normalize(text)
    chunks, total_tokens = _make_chunks(text, max_length=max_length, stride=stride)
    chunk_scores: list[float] = []

    for chunk in chunks:
        inputs = {
            "input_ids": torch.tensor([chunk["input_ids"]], dtype=torch.long).to(_DEVICE),
            "attention_mask": torch.tensor([chunk["attention_mask"]], dtype=torch.long).to(_DEVICE),
        }
        with torch.no_grad():
            logits = _MODEL(**inputs).logits
            probs = torch.softmax(logits, dim=-1)[0].cpu().tolist()
        chunk_scores.append(float(probs[1]))

    ai_score = _aggregate_scores(chunk_scores)
    human_score = 1.0 - ai_score

    return {
        "ai_score": round(ai_score, 6),
        "human_score": round(human_score, 6),
        "predicted_class": "ai" if ai_score >= threshold else "human",
        "threshold": threshold,
        "aggregation": AGGREGATION,
        "model_variant": _model_variant(_MODEL_DIR or _model_dir()),
        "model_dir": str(_MODEL_DIR or _model_dir()),
        "n_chunks": len(chunks),
        "n_tokens": total_tokens,
        "chunk_scores": [round(score, 6) for score in chunk_scores],
        "chunk_mean": round(float(sum(chunk_scores) / len(chunk_scores)), 6) if chunk_scores else 0.0,
        "chunk_max": round(max(chunk_scores), 6) if chunk_scores else 0.0,
        "ai_ratio": round(
            sum(1 for score in chunk_scores if score >= threshold) / len(chunk_scores),
            6,
        ) if chunk_scores else 0.0,
    }
