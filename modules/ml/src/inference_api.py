"""
inference_api.py
Локальний inference-шар для ручного тестування AI-detection моделей через API.
"""

from __future__ import annotations

import json
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import joblib
import pandas as pd

import ml_utils as U
import project_config as CFG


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
        positive_labels=("gemini_generation", "gpt_generation", "gemini_paraphrase"),
        model_name="LinearSVC",
    ),
    TaskSpec(
        slug="human_vs_gemini_humanized",
        description="Стрес-тест: human vs Gemini humanized",
        positive_labels=("gemini_humanized",),
        model_name="LogReg",
    ),
)


def _api_model_dir() -> Path:
    runtime = CFG.ensure_runtime_dirs()
    model_dir = Path(runtime["results_dir"]) / "api_models"
    model_dir.mkdir(parents=True, exist_ok=True)
    return model_dir


def _task_map() -> dict[str, TaskSpec]:
    return {task.slug: task for task in TASK_SPECS}


def _prepare_binary_df(df_all: pd.DataFrame, task: TaskSpec) -> pd.DataFrame:
    labels = {task.negative_label, *task.positive_labels}
    df = df_all[df_all["label"].isin(labels)].copy()
    df["binary_label"] = df["label"].isin(task.positive_labels).astype(int)
    df["clean_text"] = df["text"].map(U.clean_text)
    return df.reset_index(drop=True)


def _bundle_path(task: TaskSpec) -> Path:
    return _api_model_dir() / f"{task.slug}.joblib"


def _meta_path(task: TaskSpec) -> Path:
    return _api_model_dir() / f"{task.slug}.json"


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


def predict_text(text: str, task_slugs: list[str] | None = None) -> dict[str, Any]:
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
    likely_family = None
    family_candidates = [
        "human_vs_gemini_generation",
        "human_vs_gpt_generation",
        "human_vs_gemini_paraphrase",
        "human_vs_gemini_humanized",
    ]
    scored = [(slug, predictions[slug]["ai_score"]) for slug in family_candidates if slug in predictions]
    if scored:
        likely_family = max(scored, key=lambda item: item[1])[0]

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
