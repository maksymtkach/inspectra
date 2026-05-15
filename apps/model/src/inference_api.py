"""
inference_api.py
Ensemble inference для AI-detection: XLM-RoBERTa + TF-IDF лінійні моделі.

Архітектура:
  - XLM-RoBERTa (0.65 ваги) — сильний семантичний детектор, F1=0.9947
  - TF-IDF + LinearSVC/LogReg (0.35 ваги) — інтерпретабельні, сімейні детектори
  - Per-text token attribution: які конкретні слова/біграми з ЦЬОГО тексту
    підштовхнули рішення в бік AI або human
"""

from __future__ import annotations

import json
import logging
import re
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd
from sklearn.pipeline import Pipeline

import ml_utils as U
import project_config as CFG

logger = logging.getLogger(__name__)

# Ваги ансамблю (мають суму = 1.0)
ROBERTA_WEIGHT = 0.50
TFIDF_WEIGHT = 0.50
AI_DECISION_THRESHOLD = float(CFG.env("ML_AI_THRESHOLD", "0.65") or "0.65")
HUMAN_DECISION_THRESHOLD = float(CFG.env("ML_HUMAN_THRESHOLD", "0.35") or "0.35")


@dataclass(frozen=True)
class TaskSpec:
    slug: str
    description: str
    positive_labels: tuple[str, ...]
    negative_label: str = "human"
    model_name: str = "LinearSVC"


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
        description="Широкий детектор: human vs усі основні AI-класи",
        positive_labels=("gemini_generation", "gpt_generation", "gemini_paraphrase", "gemini_humanized"),
        model_name="LinearSVC",
    ),
    TaskSpec(
        slug="human_vs_gemini_humanized",
        description="Стрес-тест: human vs Gemini humanized",
        positive_labels=("gemini_humanized",),
        model_name="LogReg",
    ),
)

_FAMILY_LABELS: dict[str, str] = {
    "human_vs_gemini_generation": "Gemini (згенерований)",
    "human_vs_gpt_generation": "GPT (згенерований)",
    "human_vs_gemini_paraphrase": "Gemini (перефразований)",
    "human_vs_gemini_humanized": "Gemini (humanized / замаскований)",
}

_FAMILY_SLUGS = list(_FAMILY_LABELS.keys())


# ─── Шляхи до моделей ─────────────────────────────────────────────────────────

def _api_model_dir() -> Path:
    runtime = CFG.ensure_runtime_dirs()
    model_dir = Path(runtime["results_dir"]) / "api_models"
    model_dir.mkdir(parents=True, exist_ok=True)
    return model_dir


def _task_map() -> dict[str, TaskSpec]:
    return {task.slug: task for task in TASK_SPECS}


def _bundle_path(task: TaskSpec) -> Path:
    return _api_model_dir() / f"{task.slug}.joblib"


def _meta_path(task: TaskSpec) -> Path:
    return _api_model_dir() / f"{task.slug}.json"


# ─── Навчання TF-IDF моделей ──────────────────────────────────────────────────

def _prepare_binary_df(df_all: pd.DataFrame, task: TaskSpec) -> pd.DataFrame:
    labels = {task.negative_label, *task.positive_labels}
    df = df_all[df_all["label"].isin(labels)].copy()
    df["binary_label"] = df["label"].isin(task.positive_labels).astype(int)
    df["clean_text"] = df["text"].map(U.clean_text)
    return df.reset_index(drop=True)


def train_task_model(task_slug: str, force_retrain: bool = False) -> dict[str, Any]:
    task = _task_map()[task_slug]
    bundle_path = _bundle_path(task)
    meta_path = _meta_path(task)

    runtime = CFG.ensure_runtime_dirs()
    dataset_path = Path(runtime["dataset_path"])
    dataset_version = str(runtime["dataset_version"])

    if not force_retrain and bundle_path.exists() and meta_path.exists():
        meta = json.loads(meta_path.read_text(encoding="utf-8"))
        if (
            meta.get("dataset_path") == str(dataset_path)
            and meta.get("dataset_version") == dataset_version
            and meta.get("model_name") == task.model_name
            and meta.get("positive_labels") == list(task.positive_labels)
            and meta.get("negative_label") == task.negative_label
        ):
            return {"task": task, "bundle_path": bundle_path, "meta": meta}

    df_all = U.load_jsonl(dataset_path)
    df_task = _prepare_binary_df(df_all, task)
    df_tr, df_val, df_te = U.group_train_val_test_split(df_task)

    fit_df = pd.concat([df_tr, df_val], ignore_index=True)
    X_fit = fit_df["clean_text"].values
    y_fit = fit_df["binary_label"].values

    pipelines = U.build_pipelines()
    if task.model_name not in pipelines:
        raise KeyError(f"Модель `{task.model_name}` недоступна для `{task.slug}`.")

    pipe = pipelines[task.model_name]
    pipe.fit(X_fit, y_fit)

    bundle = {
        "task_slug": task.slug,
        "description": task.description,
        "positive_labels": list(task.positive_labels),
        "negative_label": task.negative_label,
        "model_name": task.model_name,
        "pipeline": pipe,
    }
    joblib.dump(bundle, bundle_path)

    meta = {
        "task_slug": task.slug,
        "description": task.description,
        "dataset_path": str(dataset_path),
        "dataset_version": dataset_version,
        "model_name": task.model_name,
        "positive_labels": list(task.positive_labels),
        "negative_label": task.negative_label,
        "fit_rows": int(len(fit_df)),
        "test_rows": int(len(df_te)),
    }
    meta_path.write_text(
        json.dumps(meta, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    return {"task": task, "bundle_path": bundle_path, "meta": meta}


def ensure_all_models(force_retrain: bool = False) -> dict[str, dict[str, Any]]:
    loaded: dict[str, dict[str, Any]] = {}
    for task in TASK_SPECS:
        loaded[task.slug] = train_task_model(task.slug, force_retrain=force_retrain)
    return loaded


def load_task_bundle(task_slug: str) -> dict[str, Any]:
    task = _task_map()[task_slug]
    bundle_path = _bundle_path(task)
    if not bundle_path.exists():
        train_task_model(task_slug, force_retrain=False)
    return joblib.load(bundle_path)


def list_models() -> list[dict[str, Any]]:
    out = []
    for task in TASK_SPECS:
        meta_path = _meta_path(task)
        meta = json.loads(meta_path.read_text(encoding="utf-8")) if meta_path.exists() else {}
        out.append(
            {
                "slug": task.slug,
                "description": task.description,
                "positive_labels": list(task.positive_labels),
                "negative_label": task.negative_label,
                "model_name": task.model_name,
                "is_cached": _bundle_path(task).exists(),
                "meta": meta,
            }
        )
    return out


# ─── Якість тексту, чанки та uncertainty ─────────────────────────────────────

_TARGET_CHUNK_MIN_WORDS = int(CFG.env("ML_CHUNK_MIN_WORDS", "120") or "120")
_TARGET_CHUNK_MAX_WORDS = int(CFG.env("ML_CHUNK_MAX_WORDS", "180") or "180")
_MIN_CHUNK_WORDS = int(CFG.env("ML_MIN_CHUNK_WORDS", "80") or "80")
_SHORT_TEXT_THRESHOLD = 80
_DISAGREEMENT_THRESHOLD = 0.40
_HIGH_DISAGREEMENT_RATIO = 0.35
_HIGH_VARIANCE_THRESHOLD = 0.04
_BROKEN_WORD_RATIO = 0.45
_ROBERTA_CLIP_MIN = 0.05
_ROBERTA_CLIP_MAX = 0.95
_ROBERTA_TEMPERATURE = float(CFG.env("ROBERTA_TEMPERATURE", "2.0") or "2.0")
_ROBERTA_COMPRESSION_FACTOR = 0.60
_UNIFORM_AI_MEAN_THRESHOLD = 0.85
_UNIFORM_AI_STD_THRESHOLD = 0.05
_UNIFORM_AI_PENALTY = 0.30
_HUMAN_SIGNAL_PENALTY_PER_SIGNAL = 0.05
_MAX_HUMAN_SIGNAL_PENALTY = 0.20

_SENTENCE_BOUNDARY_RE = re.compile(r"(?<=[.!?…])\s+(?=[\"'«“„]?[A-ZА-ЯІЇЄҐ0-9])")
_SPACE_RE = re.compile(r"\s+")
_DIRECT_QUOTE_RE = re.compile(r"[«“„\"]([^«»“”„\"]{8,})[»”\"]")
_NAMED_ENTITY_RE = re.compile(r"\b[А-ЯІЇЄҐA-Z][а-яіїєґa-z'’ʼ-]{2,}(?:\s+[А-ЯІЇЄҐA-Z][а-яіїєґa-z'’ʼ-]{2,}){0,2}\b")
_FIRST_PERSON_RE = re.compile(
    r"\b(я|мене|мені|мною|мій|моя|моє|мої|ми|нас|нам|наш|наша|i|me|my|mine|we|us|our)\b",
    re.IGNORECASE,
)
_CONCRETE_DETAIL_RE = re.compile(r"\b\d{2,4}\b|[%№$€₴]|\b(вулиц[яі]|міст[оі]|село|район|область|університет|школа|музей|театр)\b", re.IGNORECASE)
_FORMAL_PATTERNS = (
    "по-перше",
    "по-друге",
    "таким чином",
    "отже",
    "варто зазначити",
    "слід зазначити",
    "важливо підкреслити",
    "можна зробити висновок",
    "з одного боку",
    "з іншого боку",
    "in conclusion",
    "therefore",
    "it is important to note",
)
_ABSTRACT_PATTERNS = (
    "суспільство",
    "людство",
    "цінності",
    "мораль",
    "гармонія",
    "розвиток",
    "проблема",
    "питання",
    "аспект",
    "фактор",
    "phenomenon",
    "society",
    "values",
    "development",
)
_GENERALIZATION_PATTERNS = (
    "кожна людина",
    "усі люди",
    "у сучасному світі",
    "в усі часи",
    "з давніх часів",
    "неможливо переоцінити",
    "відіграє важливу роль",
    "plays an important role",
    "in modern society",
)
_TEMPORAL_PATTERNS = (
    "спочатку",
    "згодом",
    "потім",
    "після цього",
    "наступного дня",
    "пізніше",
    "тоді",
    "зрештою",
    "насамкінець",
    "раніше",
    "сьогодні",
    "учора",
    "минулого",
    "first",
    "then",
    "after that",
    "later",
    "eventually",
)


def _detect_text_quality(text: str) -> dict[str, Any]:
    """
    TODO #6: Детектує "битий" текст (PDF copy-paste, OCR артефакти).
    Повертає якість і попередження.
    """
    words = text.split()
    if not words:
        return {"quality": "empty", "broken_word_ratio": 0.0, "warning": None}

    short_count = sum(1 for w in words if len(w) <= 2)
    ratio = short_count / len(words)

    if ratio > _BROKEN_WORD_RATIO:
        warning = (
            f"Текст містить багато коротких токенів ({ratio:.0%}) — "
            "можливий артефакт копіювання з PDF або OCR. Результат менш надійний."
        )
        quality = "degraded"
    else:
        warning = None
        quality = "normal"

    return {"quality": quality, "broken_word_ratio": round(ratio, 3), "warning": warning}


def _word_count(text: str) -> int:
    return len(text.split())


def _normalize_for_chunking(text: str) -> str:
    return _SPACE_RE.sub(" ", U.robust_normalize(text)).strip()


def _split_long_sentence(sentence: str) -> list[str]:
    words = sentence.split()
    if len(words) <= _TARGET_CHUNK_MAX_WORDS:
        return [sentence]
    return [
        " ".join(words[index : index + _TARGET_CHUNK_MAX_WORDS])
        for index in range(0, len(words), _TARGET_CHUNK_MAX_WORDS)
        if words[index : index + _TARGET_CHUNK_MAX_WORDS]
    ]


def _split_sentences(text: str) -> list[str]:
    normalized = _normalize_for_chunking(text)
    if not normalized:
        return []
    raw_sentences = [part.strip() for part in _SENTENCE_BOUNDARY_RE.split(normalized) if part.strip()]
    sentences: list[str] = []
    for sentence in raw_sentences or [normalized]:
        sentences.extend(_split_long_sentence(sentence))
    return sentences


def _merge_short_chunks(chunks: list[str]) -> list[str]:
    if len(chunks) <= 1:
        return chunks

    merged: list[str] = []
    index = 0
    while index < len(chunks):
        current = chunks[index]
        current_words = _word_count(current)

        if current_words >= _MIN_CHUNK_WORDS or len(chunks) == 1:
            merged.append(current)
            index += 1
            continue

        if index + 1 < len(chunks):
            combined = f"{current} {chunks[index + 1]}".strip()
            merged.append(combined)
            index += 2
        elif merged:
            merged[-1] = f"{merged[-1]} {current}".strip()
            index += 1
        else:
            merged.append(current)
            index += 1

    return merged


def _chunk_text(text: str) -> list[str]:
    """
    Sentence-aware chunking for thesis-grade analysis.

    Target size is 120-180 words. Chunks are built from full sentences when
    possible and sub-80-word fragments are merged into neighboring chunks.
    """
    sentences = _split_sentences(text)
    if not sentences:
        return []

    chunks: list[str] = []
    current_sentences: list[str] = []
    current_word_count = 0

    for sentence in sentences:
        sentence_word_count = _word_count(sentence)
        proposed_word_count = current_word_count + sentence_word_count

        if (
            current_sentences
            and current_word_count >= _TARGET_CHUNK_MIN_WORDS
            and proposed_word_count > _TARGET_CHUNK_MAX_WORDS
        ):
            chunks.append(" ".join(current_sentences).strip())
            current_sentences = [sentence]
            current_word_count = sentence_word_count
        else:
            current_sentences.append(sentence)
            current_word_count = proposed_word_count

    if current_sentences:
        chunks.append(" ".join(current_sentences).strip())

    return _merge_short_chunks(chunks)


def _calibrate_roberta_probability(probability: float) -> float:
    """
    Calibrates overconfident RoBERTa probabilities.

    RoBERTa behaves partly as a style detector, so we never use raw softmax
    probabilities directly. The score is temperature-smoothed in logit space,
    compressed toward 0.5, and finally bounded to avoid extreme dominance.
    """
    clipped_probability = min(max(float(probability), 1e-6), 1.0 - 1e-6)
    temperature = min(max(float(_ROBERTA_TEMPERATURE), 1.5), 3.0)
    logit = np.log(clipped_probability / (1.0 - clipped_probability))
    smoothed_probability = float(1.0 / (1.0 + np.exp(-logit / temperature)))
    compressed_probability = 0.5 + (smoothed_probability - 0.5) * _ROBERTA_COMPRESSION_FACTOR

    return round(min(max(compressed_probability, _ROBERTA_CLIP_MIN), _ROBERTA_CLIP_MAX), 6)


def _predict_tfidf_models(clean_text: str) -> dict[str, Any]:
    model_results: dict[str, Any] = {}
    for task in TASK_SPECS:
        bundle = load_task_bundle(task.slug)
        pipe = bundle["pipeline"]
        probability_ai = float(pipe.predict_proba([clean_text])[0, 1])
        model_results[task.slug] = {
            "ai_score": round(probability_ai, 6),
            "human_score": round(1.0 - probability_ai, 6),
            "predicted_class": "ai" if probability_ai >= AI_DECISION_THRESHOLD else "human",
            "model_name": bundle["model_name"],
            "positive_labels": bundle["positive_labels"],
        }
    return model_results


def _aggregate_tfidf_ensemble(model_results: dict[str, Any]) -> float:
    all_ai_score = float(model_results.get("human_vs_all_ai", {}).get("ai_score", 0.0))
    family_scores = [
        float(model_results[slug]["ai_score"])
        for slug in _FAMILY_SLUGS
        if slug in model_results
    ]
    if not family_scores:
        return round(all_ai_score, 6)

    family_mean = float(np.mean(family_scores))
    family_max = float(max(family_scores))
    return round(0.50 * all_ai_score + 0.30 * family_mean + 0.20 * family_max, 6)


def _predict_roberta_chunk(chunk_text: str) -> dict[str, Any] | None:
    try:
        import roberta_inference as RB  # type: ignore

        if not RB.is_available():
            return None

        raw_result = RB.predict(chunk_text)
        calibrated_score = _calibrate_roberta_probability(raw_result["ai_score"])
        return {
            **raw_result,
            "raw_ai_score": raw_result["ai_score"],
            "ai_score": calibrated_score,
            "human_score": round(1.0 - calibrated_score, 6),
            "predicted_class": "ai" if calibrated_score >= AI_DECISION_THRESHOLD else "human",
            "calibration": (
                f"logit_temperature={_ROBERTA_TEMPERATURE};"
                f"compression={_ROBERTA_COMPRESSION_FACTOR};"
                f"clip={_ROBERTA_CLIP_MIN}_{_ROBERTA_CLIP_MAX}"
            ),
        }
    except Exception as exc:
        logger.warning(f"RoBERTa chunk inference skipped: {exc}")
        return None


def _style_meta_analysis(text: str) -> dict[str, Any]:
    lowered_text = text.lower()

    formal_matches = [pattern for pattern in _FORMAL_PATTERNS if pattern in lowered_text]
    abstract_matches = [pattern for pattern in _ABSTRACT_PATTERNS if pattern in lowered_text]
    generalization_matches = [pattern for pattern in _GENERALIZATION_PATTERNS if pattern in lowered_text]

    notes: list[str] = []
    style_flags = {
        "formal_essay_structure": len(formal_matches) >= 2,
        "high_abstraction": len(abstract_matches) >= 3,
        "moral_or_generalization_patterns": len(generalization_matches) >= 1,
    }

    if any(style_flags.values()):
        notes.append(
            "Text may resemble AI due to formal academic style rather than actual generation."
        )

    return {
        "flags": style_flags,
        "matches": {
            "formal": formal_matches[:8],
            "abstract": abstract_matches[:8],
            "generalization": generalization_matches[:8],
        },
        "notes": notes,
    }


def _sentence_lengths(text: str) -> list[int]:
    return [_word_count(sentence) for sentence in _split_sentences(text) if _word_count(sentence) > 0]


def _detect_human_signals(text: str) -> dict[str, Any]:
    lowered_text = text.lower()
    named_entity_matches = [
        match.group(0)
        for match in _NAMED_ENTITY_RE.finditer(text)
        if match.group(0).lower() not in {"текст", "людина", "штучний", "інтелект"}
    ]
    quote_matches = [match.group(1)[:120] for match in _DIRECT_QUOTE_RE.finditer(text)]
    temporal_matches = [pattern for pattern in _TEMPORAL_PATTERNS if pattern in lowered_text]
    personal_perspective_matches = [match.group(0) for match in _FIRST_PERSON_RE.finditer(text)]
    concrete_detail_matches = [match.group(0) for match in _CONCRETE_DETAIL_RE.finditer(text)]
    lengths = _sentence_lengths(text)
    sentence_length_std = float(np.std(lengths)) if len(lengths) > 1 else 0.0
    sentence_length_mean = float(np.mean(lengths)) if lengths else 0.0

    strong_signals: list[str] = []
    weak_signals: list[str] = []
    if len(named_entity_matches) >= 2:
        weak_signals.append("named_entities")
    if quote_matches:
        strong_signals.append("direct_quotes")
    if len(temporal_matches) >= 2:
        strong_signals.append("narrative_progression")
    if len(personal_perspective_matches) >= 2:
        strong_signals.append("personal_perspective")
    if len(lengths) >= 4 and sentence_length_std >= max(5.0, sentence_length_mean * 0.35):
        strong_signals.append("irregular_structure")
    if len(concrete_detail_matches) >= 2:
        strong_signals.append("concrete_details")

    signals = [*strong_signals, *weak_signals]
    penalty = min(len(strong_signals) * _HUMAN_SIGNAL_PENALTY_PER_SIGNAL, _MAX_HUMAN_SIGNAL_PENALTY)
    return {
        "signals": signals,
        "strong_signals": strong_signals,
        "weak_signals": weak_signals,
        "penalty": round(penalty, 6),
        "evidence": {
            "named_entities": named_entity_matches[:8],
            "direct_quotes": quote_matches[:4],
            "temporal_markers": temporal_matches[:8],
            "personal_perspective": personal_perspective_matches[:8],
            "concrete_details": concrete_detail_matches[:8],
            "sentence_length_std": round(sentence_length_std, 4),
            "sentence_length_mean": round(sentence_length_mean, 4),
        },
    }


def _detect_generic_text_pattern(text: str, style_analysis: dict[str, Any], human_signal_analysis: dict[str, Any]) -> dict[str, Any]:
    strong_signal_count = len(human_signal_analysis["strong_signals"])
    weak_signal_count = len(human_signal_analysis["weak_signals"])
    flags = style_analysis["flags"]
    generic_score = 0
    reasons: list[str] = []

    if flags["high_abstraction"]:
        generic_score += 1
        reasons.append("high_abstraction")
    if flags["moral_or_generalization_patterns"]:
        generic_score += 1
        reasons.append("general_philosophical_tone")
    if flags["formal_essay_structure"]:
        generic_score += 1
        reasons.append("repetitive_formal_structure")
    if strong_signal_count == 0 and weak_signal_count <= 2:
        generic_score += 1
        reasons.append("lack_of_specific_examples")

    detected = generic_score >= 2
    boost = 0.075 if detected else 0.0
    return {
        "detected": detected,
        "boost": boost,
        "reasons": reasons,
    }


def _chunk_style_notes(chunk_text: str) -> list[str]:
    style = _style_meta_analysis(chunk_text)
    notes: list[str] = []
    flags = style["flags"]
    if flags["formal_essay_structure"]:
        notes.append("Formal essay-like transitions are present.")
    if flags["high_abstraction"]:
        notes.append("The chunk uses highly abstract vocabulary.")
    if flags["moral_or_generalization_patterns"]:
        notes.append("The chunk contains broad moral or generalizing statements.")
    return notes


def _build_chunk_predictions(chunks: list[str]) -> tuple[list[dict[str, Any]], dict[str, Any], dict[str, Any] | None]:
    chunk_predictions: list[dict[str, Any]] = []
    last_roberta_result: dict[str, Any] | None = None

    for index, chunk_text in enumerate(chunks):
        clean_chunk = U.clean_text(chunk_text)
        tfidf_model_results = _predict_tfidf_models(clean_chunk)
        tfidf_score = _aggregate_tfidf_ensemble(tfidf_model_results)

        roberta_result = _predict_roberta_chunk(chunk_text)
        roberta_score = roberta_result["ai_score"] if roberta_result else None
        if roberta_result:
            last_roberta_result = roberta_result

        if roberta_score is None:
            ensemble_score = tfidf_score
            model_weights = {"roberta": 0.0, "tfidf": 1.0}
            disagreement = False
        else:
            disagreement = abs(roberta_score - tfidf_score) > _DISAGREEMENT_THRESHOLD
            # When models disagree, keep configured weights — reducing RoBERTa weight
            # on disagreement was suppressing correct AI detections on new model families.
            roberta_weight = ROBERTA_WEIGHT
            tfidf_weight = 1.0 - roberta_weight
            ensemble_score = roberta_weight * roberta_score + tfidf_weight * tfidf_score
            model_weights = {"roberta": roberta_weight, "tfidf": tfidf_weight}

        chunk_predictions.append(
            {
                "index": index,
                "text": chunk_text,
                "word_count": _word_count(chunk_text),
                "roberta": round(float(roberta_score), 6) if roberta_score is not None else None,
                "roberta_raw": roberta_result.get("raw_ai_score") if roberta_result else None,
                "tfidf": round(float(tfidf_score), 6),
                "ensemble": round(float(ensemble_score), 6),
                "disagreement": disagreement,
                "model_weights": model_weights,
                "per_model": tfidf_model_results,
                "style_notes": _chunk_style_notes(chunk_text),
            }
        )

    full_text_models = _predict_tfidf_models(U.clean_text(" ".join(chunks)))
    return chunk_predictions, full_text_models, last_roberta_result


def _stability_indicator(variance: float, disagreement_ratio: float) -> str:
    if disagreement_ratio >= _HIGH_DISAGREEMENT_RATIO or variance >= _HIGH_VARIANCE_THRESHOLD:
        return "unstable"
    if disagreement_ratio > 0 or variance >= _HIGH_VARIANCE_THRESHOLD / 2:
        return "moderate"
    return "stable"


def _dynamic_threshold(word_count: int, disagreement_ratio: float) -> float:
    # Disagreement alone should not raise the threshold — that double-penalises
    # cases where RoBERTa correctly flags AI but TF-IDF is out-of-distribution.
    return 0.70 if word_count > 500 else 0.60


def _aggregate_global_score(chunk_scores: list[float]) -> dict[str, float]:
    if not chunk_scores:
        return {
            "mean": 0.0,
            "max": 0.0,
            "ai_ratio": 0.0,
            "score": 0.0,
        }

    mean_score = float(np.mean(chunk_scores))
    max_score = float(max(chunk_scores))
    ai_ratio = float(sum(1 for score in chunk_scores if score > 0.5) / len(chunk_scores))
    final_score = 0.5 * mean_score + 0.3 * max_score + 0.2 * ai_ratio
    return {
        "mean": round(mean_score, 6),
        "max": round(max_score, 6),
        "ai_ratio": round(ai_ratio, 6),
        "score": round(final_score, 6),
    }


def _detect_uniform_ai_pattern(chunk_scores: list[float]) -> dict[str, Any]:
    if not chunk_scores:
        return {
            "detected": False,
            "mean": 0.0,
            "std": 0.0,
            "penalty": 0.0,
            "note": None,
        }

    mean_score = float(np.mean(chunk_scores))
    std_score = float(np.std(chunk_scores))
    detected = mean_score > _UNIFORM_AI_MEAN_THRESHOLD and std_score < _UNIFORM_AI_STD_THRESHOLD
    return {
        "detected": detected,
        "mean": round(mean_score, 6),
        "std": round(std_score, 6),
        "penalty": _UNIFORM_AI_PENALTY if detected else 0.0,
        "note": (
            "Uniformly high AI probability across all chunks — likely stylistic bias"
            if detected
            else None
        ),
    }


def _global_verdict(
    adjusted_score: float,
    threshold: float,
    variance: float,
    disagreement_ratio: float,
    style_bias_detected: bool,
    tfidf_score: float,
    strong_human_signals: list[str],
    weak_human_signals: list[str],
    uniform_ai_detected: bool,
    roberta_score: float | None,
) -> tuple[str, float, str]:
    stability = _stability_indicator(variance, disagreement_ratio)
    has_strong_human_signals = len(strong_human_signals) > 0
    has_multiple_strong_human_signals = len(strong_human_signals) >= 2
    has_high_disagreement = disagreement_ratio >= _HIGH_DISAGREEMENT_RATIO
    has_low_tfidf_score = tfidf_score < 0.30
    all_models_agree_ai = roberta_score is not None and roberta_score > 0.70 and tfidf_score > 0.70
    # RoBERTa is the stronger model; when it is clearly above 70% we trust it
    # over surface-level human-signal heuristics (quotes, dates, named entities
    # appear in AI biographical/informational texts as well).
    roberta_confident_ai = roberta_score is not None and roberta_score > 0.70

    if all_models_agree_ai:
        return "AI", round(max(adjusted_score, threshold), 4), stability

    if adjusted_score < 0.30 and has_strong_human_signals and not roberta_confident_ai:
        return "Human", round(1.0 - adjusted_score, 4), stability

    if has_low_tfidf_score and has_multiple_strong_human_signals and uniform_ai_detected and not roberta_confident_ai:
        return "Human (style-biased)", round(1.0 - adjusted_score, 4), stability

    if has_high_disagreement and has_low_tfidf_score and has_strong_human_signals and not roberta_confident_ai:
        return "Human (style-biased)", round(1.0 - adjusted_score, 4), stability

    if adjusted_score > threshold and (not has_strong_human_signals or roberta_confident_ai) and not style_bias_detected:
        return "AI", round(adjusted_score, 4), stability

    if has_high_disagreement:
        base_confidence = max(adjusted_score, 1.0 - adjusted_score)
        penalty = min(0.45, disagreement_ratio * 0.35 + min(variance / _HIGH_VARIANCE_THRESHOLD, 1.0) * 0.20)
        return "Uncertain", round(max(0.20, min(0.60, base_confidence - penalty)), 4), stability

    if adjusted_score > threshold and style_bias_detected:
        return "Uncertain", round(max(0.30, min(0.60, adjusted_score)), 4), stability

    if threshold - 0.10 <= adjusted_score <= threshold:
        return "Uncertain", round(max(0.25, 1.0 - abs(adjusted_score - 0.5) * 2.0), 4), stability

    return "Human", round(1.0 - adjusted_score, 4), stability


def _top_chunk_summaries(chunks: list[dict[str, Any]]) -> dict[str, list[dict[str, Any]]]:
    def summarize(chunk: dict[str, Any]) -> dict[str, Any]:
        return {
            "index": chunk["index"],
            "ensemble": chunk["ensemble"],
            "roberta": chunk["roberta"],
            "tfidf": chunk["tfidf"],
            "disagreement": chunk["disagreement"],
            "preview": chunk["text"][:240],
            "style_notes": chunk["style_notes"],
        }

    sorted_chunks = sorted(chunks, key=lambda item: item["ensemble"])
    return {
        "most_human_like": [summarize(chunk) for chunk in sorted_chunks[:2]],
        "most_ai_like": [summarize(chunk) for chunk in reversed(sorted_chunks[-2:])],
    }


# ─── Per-text token attribution ───────────────────────────────────────────────

def _text_feature_attribution(
    pipe: Pipeline,
    clean: str,
    top_n: int = 10,
) -> dict[str, list[tuple[str, float]]]:
    """
    Повертає токени з ЦЬОГО тексту, що найбільше вплинули на рішення.

    contribution_i = tfidf_value_i × coefficient_i
      > 0 → токен тягне до AI
      < 0 → токен тягне до human

    Тільки токени, присутні в даному тексті (tfidf > 0).
    """
    vectorizer = pipe.named_steps["tfidf"]
    classifier = pipe.named_steps["clf"]

    if hasattr(classifier, "coef_"):
        coefs = classifier.coef_.ravel()
    elif hasattr(classifier, "calibrated_classifiers_"):
        coefs = np.mean(
            [c.estimator.coef_.ravel() for c in classifier.calibrated_classifiers_],
            axis=0,
        )
    else:
        return {"toward_ai": [], "toward_human": []}

    feature_names = vectorizer.get_feature_names_out()
    tfidf_vec = vectorizer.transform([clean]).toarray()[0]

    nonzero_idx = np.where(tfidf_vec > 0)[0]
    if len(nonzero_idx) == 0:
        return {"toward_ai": [], "toward_human": []}

    contributions = tfidf_vec[nonzero_idx] * coefs[nonzero_idx]
    names = feature_names[nonzero_idx]

    ai_mask = contributions > 0
    human_mask = contributions < 0

    def _sorted_pairs(mask: np.ndarray, n: int) -> list[tuple[str, float]]:
        if not mask.any():
            return []
        c = contributions[mask]
        n_arr = names[mask]
        idx = np.argsort(np.abs(c))[::-1][:n]
        return [(str(n_arr[i]), round(float(c[i]), 4)) for i in idx]

    return {
        "toward_ai": _sorted_pairs(ai_mask, top_n),
        "toward_human": _sorted_pairs(human_mask, top_n),
    }


# ─── Пояснення ────────────────────────────────────────────────────────────────

def _build_explanation(
    final_score: float,
    verdict: str,
    confidence: float,
    chunk_predictions: list[dict[str, Any]],
    analysis: dict[str, Any],
    word_count: int,
) -> dict[str, str]:
    verdict_text = (
        f"Final verdict: {verdict}. Mean chunk AI score is {round(final_score * 100, 1)}% "
        f"with confidence {round(confidence * 100, 1)}%."
    )
    signal_text = (
        f"Chunk variance is {analysis['variance']:.4f}; "
        f"model disagreement ratio is {round(analysis['disagreement_ratio'] * 100, 1)}%."
    )
    model_text = (
        "The decision is based on sentence-aware chunks. Each chunk combines calibrated "
        f"XLM-RoBERTa ({ROBERTA_WEIGHT:.1f}) and TF-IDF ensemble ({TFIDF_WEIGHT:.1f}); "
        "single-token explanations are intentionally not used."
    )
    ai_like = analysis["top_chunks"]["most_ai_like"]
    human_like = analysis["top_chunks"]["most_human_like"]
    family_text = (
        f"Most AI-like chunk indexes: {[chunk['index'] for chunk in ai_like]}. "
        f"Most human-like chunk indexes: {[chunk['index'] for chunk in human_like]}."
    )
    note_text = " ".join(analysis["notes"])
    style_bias_text = ""
    if analysis["style_bias_detected"]:
        style_bias_text = (
            "High AI probability is driven by consistent stylistic patterns typical "
            "of formal writing rather than decisive evidence of machine generation."
        )
    human_signal_text = ""
    if analysis["strong_human_signals_detected"]:
        human_signal_text = (
            "Strong human-specific evidence detected: "
            + ", ".join(analysis["strong_human_signals_detected"])
            + "."
        )
    elif analysis["weak_human_signals_detected"]:
        human_signal_text = (
            "Text contains named entities, but lacks strong human-specific features "
            "such as personal perspective or concrete details."
        )
    word_text = f"Довжина тексту: {word_count} слів."

    full = " ".join(
        filter(
            None,
            [
                verdict_text,
                signal_text,
                model_text,
                family_text,
                style_bias_text,
                human_signal_text,
                note_text,
                word_text,
            ],
        )
    )

    return {
        "verdict_text": verdict_text,
        "family_text": family_text,
        "signal_text": signal_text,
        "model_text": model_text,
        "word_text": word_text,
        "full_text": full,
    }


# ─── Основний ensemble inference ──────────────────────────────────────────────

def predict_ensemble(text: str) -> dict[str, Any]:
    """
    Chunk-first ensemble: calibrated XLM-RoBERTa + TF-IDF model family.

    The primary output follows the thesis-oriented structured format:
    final_score, verdict, confidence, chunks, analysis.
    Backward-compatible fields are retained for the web app.
    """
    if not isinstance(text, str) or not text.strip():
        raise ValueError("Порожній текст не можна передати на inference.")

    normalized_text = _normalize_for_chunking(text)
    chunks = _chunk_text(normalized_text)
    word_count = _word_count(normalized_text)
    warnings: list[str] = []

    text_quality_info = _detect_text_quality(text)
    if text_quality_info["warning"]:
        warnings.append(text_quality_info["warning"])
    if word_count < _SHORT_TEXT_THRESHOLD:
        warnings.append(
            f"Текст короткий ({word_count} слів < {_SHORT_TEXT_THRESHOLD}). "
            "Результат менш надійний — моделі потребують більше контексту."
        )

    chunk_predictions, tfidf_results, roberta_result = _build_chunk_predictions(chunks)
    chunk_scores = [chunk["ensemble"] for chunk in chunk_predictions]
    aggregation = _aggregate_global_score(chunk_scores)
    raw_final_score = aggregation["score"]
    variance = float(np.var(chunk_scores)) if len(chunk_scores) > 1 else 0.0
    disagreement_count = sum(1 for chunk in chunk_predictions if chunk["disagreement"])
    disagreement_ratio = disagreement_count / len(chunk_predictions) if chunk_predictions else 0.0
    tfidf_chunk_scores = [chunk["tfidf"] for chunk in chunk_predictions]
    tfidf_chunk_mean = float(np.mean(tfidf_chunk_scores)) if tfidf_chunk_scores else 0.0
    roberta_chunk_scores = [
        chunk["roberta"]
        for chunk in chunk_predictions
        if chunk["roberta"] is not None
    ]
    threshold = _dynamic_threshold(word_count, disagreement_ratio)
    uniform_ai_pattern = _detect_uniform_ai_pattern(roberta_chunk_scores)

    style_analysis = _style_meta_analysis(normalized_text)
    human_signal_analysis = _detect_human_signals(normalized_text)
    generic_text_pattern = _detect_generic_text_pattern(normalized_text, style_analysis, human_signal_analysis)
    notes = list(style_analysis["notes"])
    if uniform_ai_pattern["note"]:
        notes.append(uniform_ai_pattern["note"])
    if disagreement_ratio >= _HIGH_DISAGREEMENT_RATIO:
        if tfidf_chunk_mean < 0.30 and human_signal_analysis["signals"]:
            notes.append(
                "Transformer detects AI-like stylistic patterns, but lexical and structural signals strongly indicate human authorship."
            )
        else:
            notes.append("Model disagreement remains unresolved after lexical and structural checks.")
    if variance >= _HIGH_VARIANCE_THRESHOLD:
        notes.append("Chunk scores vary strongly across the text; the document is not stylistically uniform.")
    if generic_text_pattern["detected"]:
        notes.append("Generic academic or philosophical structure increases AI-risk slightly.")
    if human_signal_analysis["weak_signals"] and not human_signal_analysis["strong_signals"]:
        notes.append(
            "Text contains named entities or generic human-like markers, but lacks strong human-specific features such as personal perspective or concrete details."
        )

    style_bias_detected = bool(uniform_ai_pattern["detected"] or style_analysis["notes"])
    roberta_mean_for_penalty = float(np.mean(roberta_chunk_scores)) if roberta_chunk_scores else None
    # Skip the human-signal penalty when RoBERTa is confidently AI (>70%):
    # named entities, quotes and dates appear naturally in AI-generated biographical
    # and informational texts and are not reliable human indicators in that case.
    human_penalty = (
        0.0
        if roberta_mean_for_penalty is not None and roberta_mean_for_penalty > 0.70
        else float(human_signal_analysis["penalty"])
    )
    adjusted_score = max(
        0.0,
        min(1.0, raw_final_score + float(generic_text_pattern["boost"]))
        - float(uniform_ai_pattern["penalty"])
        - human_penalty,
    )
    verdict, confidence, stability = _global_verdict(
        adjusted_score=adjusted_score,
        threshold=threshold,
        variance=variance,
        disagreement_ratio=disagreement_ratio,
        style_bias_detected=style_bias_detected,
        tfidf_score=tfidf_chunk_mean,
        strong_human_signals=human_signal_analysis["strong_signals"],
        weak_human_signals=human_signal_analysis["weak_signals"],
        uniform_ai_detected=bool(uniform_ai_pattern["detected"]),
        roberta_score=float(np.mean(roberta_chunk_scores)) if roberta_chunk_scores else None,
    )
    warnings.extend(notes)

    top_chunks = _top_chunk_summaries(chunk_predictions)
    analysis = {
        "raw_score": round(raw_final_score, 6),
        "adjusted_score": round(adjusted_score, 6),
        "threshold": threshold,
        "aggregation": aggregation,
        "tfidf_mean": round(tfidf_chunk_mean, 6),
        "variance": round(variance, 6),
        "disagreement_ratio": round(disagreement_ratio, 6),
        "disagreement_count": disagreement_count,
        "chunk_count": len(chunk_predictions),
        "stability": stability,
        "style_bias_detected": style_bias_detected,
        "verdict_subtype": "style_biased_human" if verdict == "Human (style-biased)" else None,
        "uniform_ai_pattern": uniform_ai_pattern["detected"],
        "uniform_ai_pattern_details": uniform_ai_pattern,
        "human_signals_detected": human_signal_analysis["signals"],
        "strong_human_signals_detected": human_signal_analysis["strong_signals"],
        "weak_human_signals_detected": human_signal_analysis["weak_signals"],
        "human_signal_details": human_signal_analysis,
        "generic_text_pattern": generic_text_pattern,
        "notes": notes,
        "style": style_analysis,
        "top_chunks": top_chunks,
    }

    family_scored = [
        (slug, tfidf_results[slug]["ai_score"])
        for slug in _FAMILY_SLUGS
        if slug in tfidf_results
    ]
    likely_family: str | None = max(family_scored, key=lambda x: x[1])[0] if family_scored else None
    likely_family_score = dict(family_scored).get(likely_family, 0.0) if likely_family else 0.0

    explanation = _build_explanation(
        final_score=adjusted_score,
        verdict=verdict,
        confidence=confidence,
        chunk_predictions=chunk_predictions,
        analysis=analysis,
        word_count=word_count,
    )
    compatibility_label = "ai" if verdict == "AI" else "human"
    if verdict == "Uncertain":
        compatibility_label = "ai" if adjusted_score >= 0.5 else "human"

    roberta_scores = [chunk["roberta"] for chunk in chunk_predictions if chunk["roberta"] is not None]
    tfidf_scores = [chunk["tfidf"] for chunk in chunk_predictions]
    roberta_mean = float(np.mean(roberta_scores)) if roberta_scores else None
    tfidf_mean = float(np.mean(tfidf_scores)) if tfidf_scores else 0.0
    sources = {
        "roberta": round(roberta_mean, 6) if roberta_mean is not None else None,
        "tfidf": round(tfidf_mean, 6),
        "weights": {
            "roberta": ROBERTA_WEIGHT if roberta_mean is not None else 0.0,
            "tfidf": TFIDF_WEIGHT if roberta_mean is not None else 1.0,
        },
    }
    chunk_analysis = {
        "chunk_count": len(chunk_predictions),
        "chunk_scores": [round(score, 6) for score in chunk_scores],
        "chunk_max": round(max(chunk_scores), 6) if chunk_scores else 0.0,
        "chunk_mean": aggregation["mean"],
        "suspicious_chunks": [
            chunk["index"]
            for chunk in chunk_predictions
            if chunk["ensemble"] >= threshold
        ],
    }

    return {
        "final_score": round(adjusted_score, 6),
        "raw_final_score": round(raw_final_score, 6),
        "verdict": verdict,
        "confidence": round(confidence, 4),
        "chunks": chunk_predictions,
        "analysis": analysis,
        "text_length": len(text),
        "word_count": word_count,
        "warnings": warnings,
        "models_conflict": disagreement_ratio > 0,
        "text_quality": text_quality_info["quality"],
        "overall": {
            "overall_ai_score": round(adjusted_score, 6),
            "overall_label": compatibility_label,
            "likely_family": likely_family,
        },
        "ensemble": {
            "overall_ai_score": round(adjusted_score, 6),
            "raw_score": round(raw_final_score, 6),
            "threshold": threshold,
            "sources": sources,
        },
        "likely_family": likely_family,
        "likely_family_score": round(likely_family_score, 4),
        "likely_family_label": _FAMILY_LABELS.get(likely_family, likely_family) if likely_family else None,
        "attribution": {"toward_ai": [], "toward_human": []},
        "chunk_analysis": chunk_analysis,
        "explanation": explanation,
        "per_model": tfidf_results,
        "roberta": roberta_result,
    }


# ─── Legacy: TF-IDF only (для зворотної сумісності) ──────────────────────────

def predict_text(text: str, task_slugs: list[str] | None = None) -> dict[str, Any]:
    """Legacy endpoint: тільки TF-IDF моделі без RoBERTa та attribution."""
    if not isinstance(text, str) or not text.strip():
        raise ValueError("Порожній текст не можна передати на inference.")

    cleaned = U.clean_text(text)
    slugs = task_slugs or [task.slug for task in TASK_SPECS]

    predictions: dict[str, Any] = {}
    for slug in slugs:
        bundle = load_task_bundle(slug)
        pipe = bundle["pipeline"]
        proba_ai = float(pipe.predict_proba([cleaned])[0, 1])
        pred = int(proba_ai >= 0.5)
        predictions[slug] = {
            "positive_labels": bundle["positive_labels"],
            "negative_label": bundle["negative_label"],
            "model_name": bundle["model_name"],
            "ai_score": round(proba_ai, 6),
            "human_score": round(1.0 - proba_ai, 6),
            "predicted_class": "ai" if pred == 1 else "human",
        }

    overall = predictions.get("human_vs_all_ai")
    scored = [(slug, predictions[slug]["ai_score"]) for slug in _FAMILY_SLUGS if slug in predictions]
    likely_family = max(scored, key=lambda item: item[1])[0] if scored else None

    return {
        "text_length": len(text),
        "word_count": len(cleaned.split()),
        "overall": {
            "primary_detector": "human_vs_all_ai" if overall else None,
            "overall_ai_score": overall["ai_score"] if overall else None,
            "overall_label": overall["predicted_class"] if overall else None,
            "likely_family": likely_family,
        },
        "predictions": predictions,
    }
