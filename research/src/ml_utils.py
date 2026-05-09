"""
ml_utils.py
Спільні утиліти для всіх експериментів з виявлення AI-текстів.
Імпортується з кожного experiment-ноутбука.
"""

import re
import json
import time
import unicodedata
import warnings
from collections import OrderedDict
from pathlib import Path
from typing import Optional

import numpy as np
import pandas as pd
import matplotlib.pyplot as plt
import seaborn as sns
import project_config as CFG

from sklearn.model_selection import GroupShuffleSplit, train_test_split
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.svm import LinearSVC
from sklearn.ensemble import RandomForestClassifier
from sklearn.calibration import CalibratedClassifierCV
from sklearn.pipeline import Pipeline, FeatureUnion
from sklearn.metrics import (
    accuracy_score,
    precision_score,
    recall_score,
    f1_score,
    roc_auc_score,
    confusion_matrix,
    RocCurveDisplay,
    ConfusionMatrixDisplay,
    classification_report,
)

try:
    from xgboost import XGBClassifier
    XGBOOST_AVAILABLE = True
except Exception:
    # ImportError  — пакет не встановлений
    # XGBoostError — встановлений, але не завантажується нативна бібліотека
    #                (наприклад, відсутній libomp на macOS → brew install libomp)
    XGBOOST_AVAILABLE = False

warnings.filterwarnings("ignore")

# ─── Глобальні константи ──────────────────────────────────────────────────────
RANDOM_SEED        = 42
TEST_SIZE          = 0.2
VALIDATION_SIZE    = 0.1
TFIDF_MAX_FEATURES = 50_000
TFIDF_NGRAM_RANGE  = (1, 2)

np.random.seed(RANDOM_SEED)

plt.rcParams.update({
    "figure.dpi": 120,
    "axes.spines.top":   False,
    "axes.spines.right": False,
    "font.size": 11,
})


# ─── Завантаження даних ───────────────────────────────────────────────────────

LABEL_ALIASES = {
    "human": "human",
    "ai_gemini": "gemini_generation",
    "ai_gpt": "gpt_generation",
    "ai_paraphrase": "gemini_paraphrase",
    "ai_humanized": "gemini_humanized",
}


def normalize_dataset_schema(df: pd.DataFrame) -> pd.DataFrame:
    """
    Приводить різні версії датасету до сумісної схеми пайплайну.

    Очікувані базові поля після нормалізації:
      id, source_id, text, label, domain, word_count
    """
    if df.empty:
        return df

    out = df.copy()

    if "source_id" not in out.columns and "sourceId" in out.columns:
        out["source_id"] = out["sourceId"]

    if "label" not in out.columns and "dataset_label" in out.columns:
        out["label"] = out["dataset_label"].map(LABEL_ALIASES).fillna(out["dataset_label"])

    if "label" in out.columns:
        out["label"] = out["label"].replace(LABEL_ALIASES)

    if "word_count" not in out.columns:
        out["word_count"] = np.nan

    if "generated_word_count" in out.columns:
        out["word_count"] = out["word_count"].fillna(out["generated_word_count"])

    if "text" in out.columns:
        computed_word_count = out["text"].fillna("").astype(str).str.split().str.len()
        out["word_count"] = out["word_count"].fillna(computed_word_count)

    if "domain" not in out.columns:
        out["domain"] = "unknown"

    if "source_id" not in out.columns and "id" in out.columns:
        out["source_id"] = out["id"]

    required = ["id", "source_id", "text", "label", "domain", "word_count"]
    missing = [col for col in required if col not in out.columns]
    if missing:
        raise ValueError(
            "Dataset schema is incompatible with the ML pipeline. "
            f"Missing columns after normalization: {missing}"
        )

    return out

def load_jsonl(path: str | Path) -> pd.DataFrame:
    """Завантажує JSONL-файл у DataFrame."""
    records = []
    with open(path, "r", encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if line:
                records.append(json.loads(line))
    return normalize_dataset_schema(pd.DataFrame(records))


# ─── Передобробка ─────────────────────────────────────────────────────────────

_RE_HTML  = re.compile(r"<[^>]+>")
_RE_URL   = re.compile(r"https?://\S+|www\.\S+")
_RE_SPACE = re.compile(r"\s+")
_RE_SINGLE_CHAR_RUN = re.compile(r"(?<!\w)(?:\w ){2,}\w(?!\w)")
_QUOTE_TRANSLATION = str.maketrans({
    "“": '"',
    "”": '"',
    "„": '"',
    "«": '"',
    "»": '"',
    "‘": "'",
    "’": "'",
    "‚": "'",
    "‛": "'",
})
_DASH_TRANSLATION = str.maketrans({
    "–": "-",
    "—": "-",
    "−": "-",
    "‑": "-",
    "‒": "-",
})


def robust_normalize(text: str) -> str:
    """
    Стійка нормалізація тексту (TODO #1):
    - NFKC Unicode normalize (ﬁ→fi, ½→1/2, etc.)
    - Прибирає приховані Unicode format/control символи
    - Зшиває runs розбитих слів: "т е к с т" → "текст"
    - Прибирає зайві пробіли
    """
    if not isinstance(text, str):
        return ""
    text = unicodedata.normalize("NFKC", text)
    text = text.translate(_QUOTE_TRANSLATION)
    text = text.translate(_DASH_TRANSLATION)

    chars: list[str] = []
    for char in text:
        category = unicodedata.category(char)
        if char.isspace():
            chars.append(" ")
        elif category == "Cf":
            continue
        elif category == "Cc":
            continue
        else:
            chars.append(char)

    text = "".join(chars)
    text = _RE_SINGLE_CHAR_RUN.sub(lambda match: match.group(0).replace(" ", ""), text)
    return _RE_SPACE.sub(" ", text).strip()


def clean_text(text: str) -> str:
    """Базове очищення тексту: robust normalize → HTML/URL off → lower → quotes/dashes/spaces."""
    if not isinstance(text, str):
        return ""
    text = robust_normalize(text)
    text = _RE_HTML.sub(" ", text)
    text = _RE_URL.sub(" ", text)
    text = text.lower()
    text = text.translate(_QUOTE_TRANSLATION)
    text = text.translate(_DASH_TRANSLATION)
    text = _RE_SPACE.sub(" ", text)
    return text.strip()


def normalize_feature_token(token: str) -> str:
    """
    Грубо нормалізує TF-IDF фічу для інтерпретації, не для навчання.

    Мета:
    - звести повтори на кшталт `et`, `al`, `et al`
    - прибрати шум від регістру та зайвих пробілів
    - не змінювати саму модель, лише спосіб показу top-features
    """
    token = str(token).strip().lower()
    token = _RE_SPACE.sub(" ", token)

    # Згортання типових бібліографічних форм
    token = token.replace("et. al.", "et al")
    token = token.replace("et. al", "et al")

    return token


def deduplicate_ranked_features(
    feature_names: np.ndarray | list[str],
    scores: np.ndarray | list[float],
    top_n: int = 20,
) -> tuple[list[str], list[float]]:
    """
    Повертає top-N фіч без майже-дублікатів для інтерпретації.

    Правила:
    - беремо фічі у вже відсортованому порядку важливості
    - зливаємо фічі з однаковою нормалізованою формою
    - не беремо unigram, якщо вже взяли bigram, що його містить
    - не беремо bigram, якщо вже взяли його складові як сильніші окремі сигнали
    """
    selected: list[str] = []
    selected_scores: list[float] = []
    selected_norms: list[str] = []
    token_sets: list[set[str]] = []

    for raw_name, raw_score in zip(feature_names, scores):
        name = str(raw_name)
        norm = normalize_feature_token(name)
        if not norm:
            continue

        norm_tokens = set(norm.split())
        if not norm_tokens:
            continue

        duplicate = False
        for prev_norm, prev_tokens in zip(selected_norms, token_sets):
            if norm == prev_norm:
                duplicate = True
                break

            # `et`, `al` after `et al`
            if len(norm_tokens) == 1 and norm_tokens.issubset(prev_tokens):
                duplicate = True
                break

            # `et al` after `et` and `al`
            if len(prev_tokens) == 1 and prev_tokens.issubset(norm_tokens):
                if len(norm_tokens) <= 2:
                    duplicate = True
                    break

        if duplicate:
            continue

        selected.append(name)
        selected_scores.append(float(raw_score))
        selected_norms.append(norm)
        token_sets.append(norm_tokens)

        if len(selected) >= top_n:
            break

    return selected, selected_scores


def top_features_by_class(
    pipeline: Pipeline,
    top_n: int = 20,
) -> dict[str, list[tuple[str, float]]]:
    """
    Повертає top-features для позитивного та негативного класу
    з post-processing для чистішої інтерпретації.
    """
    vectorizer = pipeline.named_steps["tfidf"]
    classifier = pipeline.named_steps["clf"]

    if hasattr(classifier, "coef_"):
        coefs = classifier.coef_.ravel()
    elif hasattr(classifier, "calibrated_classifiers_"):
        coefs = np.mean(
            [c.estimator.coef_.ravel() for c in classifier.calibrated_classifiers_],
            axis=0,
        )
    else:
        raise ValueError("Feature importance unavailable for this classifier type.")

    feature_names = np.array(vectorizer.get_feature_names_out())

    pos_idx = np.argsort(coefs)[::-1]
    neg_idx = np.argsort(coefs)

    pos_names, pos_scores = deduplicate_ranked_features(
        feature_names[pos_idx],
        coefs[pos_idx],
        top_n=top_n,
    )
    neg_names, neg_scores = deduplicate_ranked_features(
        feature_names[neg_idx],
        np.abs(coefs[neg_idx]),
        top_n=top_n,
    )

    return {
        "positive": list(zip(pos_names, pos_scores)),
        "negative": list(zip(neg_names, neg_scores)),
    }


# ─── Розбиття даних ───────────────────────────────────────────────────────────

def group_train_test_split(
    df: pd.DataFrame,
    group_col: str = "source_id",
    test_size: float = TEST_SIZE,
    random_state: int = RANDOM_SEED,
) -> tuple[pd.DataFrame, pd.DataFrame]:
    """
    Розбиває DataFrame на train/test по групах `group_col`.
    Гарантує, що жодна група не перетинається між частинами.
    Підходить для датасетів, де AI-тексти породжені з людських джерел.
    """
    groups = df[group_col].values
    gss = GroupShuffleSplit(
        n_splits=1, test_size=test_size, random_state=random_state
    )
    train_idx, test_idx = next(gss.split(df, groups=groups))
    df_train = df.iloc[train_idx].reset_index(drop=True)
    df_test  = df.iloc[test_idx].reset_index(drop=True)

    overlap = set(df_train[group_col]) & set(df_test[group_col])
    assert len(overlap) == 0, (
        f"ПОМИЛКА: {len(overlap)} груп source_id перетинаються між train і test!"
    )
    return df_train, df_test


def _build_group_strata(
    df: pd.DataFrame,
    group_col: str,
) -> pd.DataFrame:
    """
    Будує таблицю унікальних груп для group-level stratification.

    Для цього проєкту коректна strata на рівні групи — це `domain`.
    `label` тут не потрібен, бо в бінарних задачах один `source_id`
    вже містить і human, і AI-текст.
    """
    required_cols = {group_col, "domain"}
    missing = required_cols - set(df.columns)
    if missing:
        raise ValueError(
            "Для стратифікованого group split потрібні колонки "
            f"{sorted(required_cols)}; відсутні: {sorted(missing)}"
        )

    group_meta = (
        df[[group_col, "domain"]]
        .astype({group_col: str, "domain": str})
        .drop_duplicates()
        .groupby(group_col, sort=False)
        .agg(
            strata=("domain", lambda s: "###".join(sorted(set(s.tolist())))),
        )
        .reset_index()
        .rename(columns={group_col: "group_id"})
        .reset_index(drop=True)
    )
    return group_meta


def _choose_stratify_labels(group_meta: pd.DataFrame) -> np.ndarray | None:
    """
    Повертає найсильнішу допустиму стратифікацію для group split.

    Пріоритет:
    1. `domain`
    2. без стратифікації
    """
    counts = group_meta["strata"].value_counts(dropna=False)
    if not counts.empty and counts.min() >= 2 and len(counts) >= 2:
        return group_meta["strata"].to_numpy(dtype=object)
    return None


def _stratified_group_train_test_split(
    df: pd.DataFrame,
    group_col: str,
    test_size: float,
    random_state: int,
) -> tuple[pd.DataFrame, pd.DataFrame]:
    """
    Розбиває DataFrame на train/test по групах `group_col`
    зі stratification на рівні груп за `domain`.
    """
    group_meta = _build_group_strata(df, group_col=group_col)

    stratify_labels = _choose_stratify_labels(group_meta)

    train_groups, test_groups = train_test_split(
        group_meta["group_id"].to_numpy(dtype=object),
        test_size=test_size,
        random_state=random_state,
        stratify=stratify_labels,
    )

    df_local = df.copy()
    group_series = df_local[group_col].astype(str)
    df_train = df_local[group_series.isin(set(train_groups))].reset_index(drop=True)
    df_test = df_local[group_series.isin(set(test_groups))].reset_index(drop=True)

    overlap = set(df_train[group_col].astype(str)) & set(df_test[group_col].astype(str))
    assert len(overlap) == 0, (
        f"ПОМИЛКА: {len(overlap)} груп source_id перетинаються між train і test!"
    )
    return df_train, df_test


def group_train_val_test_split(
    df: pd.DataFrame,
    group_col: str = "source_id",
    val_size: float = VALIDATION_SIZE,
    test_size: float = TEST_SIZE,
    random_state: int = RANDOM_SEED,
) -> tuple[pd.DataFrame, pd.DataFrame, pd.DataFrame]:
    """
    Розбиває DataFrame на train/validation/test по групах `group_col`.

    Використовується один канонічний протокол:
    - train: основне навчання
    - validation: малий unseen holdout для швидких проміжних перевірок
    - test: фінальний unseen holdout для підсумкової оцінки

    Інваріанти:
    - група = `source_id` (жодна група не перетинається між split-ами)
    - стратифікація = `domain + label` на рівні груп
    """
    if val_size <= 0 or test_size <= 0:
        raise ValueError("val_size і test_size мають бути > 0.")
    if val_size + test_size >= 1:
        raise ValueError("Сума val_size і test_size має бути < 1.")

    if "id" in df.columns:
        manifest_path = Path(CFG.runtime_paths()["split_dir"]) / "split_manifest.csv"
        if manifest_path.exists():
            manifest = pd.read_csv(manifest_path, usecols=["id", "source_id", "split"])
            local = df.copy()
            local["id"] = local["id"].astype(str)
            manifest["id"] = manifest["id"].astype(str)
            filtered = manifest[manifest["id"].isin(set(local["id"]))].copy()

            if len(filtered) == len(local):
                merged = local.merge(
                    filtered,
                    on="id",
                    how="inner",
                    suffixes=("", "_manifest"),
                )
                manifest_group_col = f"{group_col}_manifest"
                if manifest_group_col in merged.columns:
                    if not (merged[group_col].astype(str) == merged[manifest_group_col].astype(str)).all():
                        raise ValueError(
                            f"Split manifest `{manifest_path}` disagrees with dataset `{group_col}` values."
                        )
                    merged = merged.drop(columns=[manifest_group_col])

                train_df = merged[merged["split"] == "train"].drop(columns=["split"]).reset_index(drop=True)
                val_df = merged[merged["split"] == "validation"].drop(columns=["split"]).reset_index(drop=True)
                test_df = merged[merged["split"] == "test"].drop(columns=["split"]).reset_index(drop=True)

                overlap = (
                    set(train_df[group_col].astype(str)) & set(val_df[group_col].astype(str))
                ) | (
                    set(train_df[group_col].astype(str)) & set(test_df[group_col].astype(str))
                ) | (
                    set(val_df[group_col].astype(str)) & set(test_df[group_col].astype(str))
                )
                if overlap:
                    raise ValueError(
                        f"ПОМИЛКА: {len(overlap)} груп source_id перетинаються між train/validation/test!"
                    )
                return train_df, val_df, test_df

    train_df, holdout_df = _stratified_group_train_test_split(
        df=df,
        group_col=group_col,
        test_size=val_size + test_size,
        random_state=random_state,
    )
    relative_test_size = test_size / (val_size + test_size)
    val_df, test_df = _stratified_group_train_test_split(
        df=holdout_df,
        group_col=group_col,
        test_size=relative_test_size,
        random_state=random_state + 1,
    )
    return train_df, val_df, test_df


def build_split_manifest(
    df: pd.DataFrame,
    group_col: str = "source_id",
    val_size: float = VALIDATION_SIZE,
    test_size: float = TEST_SIZE,
    random_state: int = RANDOM_SEED,
) -> pd.DataFrame:
    """
    Повертає manifest із колонками `id`, `source_id`, `split`
    для відтворюваного train/validation/test протоколу.
    """
    train_df, val_df, test_df = group_train_val_test_split(
        df=df,
        group_col=group_col,
        val_size=val_size,
        test_size=test_size,
        random_state=random_state,
    )

    manifest = pd.concat(
        [
            train_df[["id", group_col]].assign(split="train"),
            val_df[["id", group_col]].assign(split="validation"),
            test_df[["id", group_col]].assign(split="test"),
        ],
        ignore_index=True,
    )
    manifest = manifest.rename(columns={group_col: "source_id"})
    return manifest.sort_values(["split", "source_id", "id"]).reset_index(drop=True)


def split_domain_balance_report(
    train_df: pd.DataFrame,
    val_df: pd.DataFrame,
    test_df: pd.DataFrame,
    label_col: str = "label",
    domain_col: str = "domain",
) -> tuple[pd.DataFrame, pd.DataFrame]:
    """
    Повертає дві таблиці для перевірки балансу доменів між split-ами:
    - абсолютні кількості
    - частки доменів усередині кожного класу та split-а
    """
    frames = []
    for split_name, frame in [
        ("train", train_df),
        ("validation", val_df),
        ("test", test_df),
    ]:
        local = frame[[label_col, domain_col]].copy()
        local["split"] = split_name
        frames.append(local)

    combined = pd.concat(frames, ignore_index=True)

    counts = (
        combined
        .groupby([label_col, domain_col, "split"], dropna=False)
        .size()
        .unstack("split", fill_value=0)
        .sort_index()
    )

    shares = (
        combined
        .groupby([label_col, "split", domain_col], dropna=False)
        .size()
        .groupby(level=[0, 1], group_keys=False)
        .apply(lambda s: s / s.sum())
        .rename("share")
        .reset_index()
        .pivot(index=[label_col, domain_col], columns="split", values="share")
        .fillna(0.0)
        .sort_index()
    )

    return counts, shares.round(4)


# ─── Побудова моделей ─────────────────────────────────────────────────────────

def build_tfidf_vectorizer() -> TfidfVectorizer:
    """Word-level TF-IDF (уніграми + біграми)."""
    return TfidfVectorizer(
        max_features=TFIDF_MAX_FEATURES,
        ngram_range=TFIDF_NGRAM_RANGE,
        sublinear_tf=True,
        min_df=5,
        strip_accents="unicode",
        analyzer="word",
        token_pattern=r"(?u)\b\w+\b",
    )


def build_char_tfidf_vectorizer() -> TfidfVectorizer:
    """Char-level TF-IDF (3-5 грами) — стійкий до спотвореного тексту (TODO #2)."""
    return TfidfVectorizer(
        max_features=30_000,
        ngram_range=(3, 5),
        sublinear_tf=True,
        min_df=5,
        analyzer="char_wb",   # char_wb: не перетинає межі слів
        strip_accents="unicode",
    )


def build_combined_vectorizer() -> FeatureUnion:
    """Word TF-IDF + Char TF-IDF через FeatureUnion (TODO #2)."""
    return FeatureUnion([
        ("word", build_tfidf_vectorizer()),
        ("char", build_char_tfidf_vectorizer()),
    ])


def build_pipelines() -> dict[str, Pipeline]:
    """
    Повертає словник {name: Pipeline}.
    XGBoost додається лише якщо бібліотека встановлена.
    """
    pipes: dict[str, Pipeline] = {
        "LogReg": Pipeline([
            ("tfidf", build_tfidf_vectorizer()),
            ("clf", LogisticRegression(
                max_iter=1000, C=1.0, solver="saga",
                n_jobs=-1, random_state=RANDOM_SEED,
            )),
        ]),
        "LinearSVC": Pipeline([
            ("tfidf", build_tfidf_vectorizer()),
            ("clf", CalibratedClassifierCV(
                LinearSVC(C=0.5, max_iter=2000, random_state=RANDOM_SEED)
            )),
        ]),
        # TODO #2: Combined word+char TF-IDF — стійкий до спотвореного тексту
        "LinearSVC_Combined": Pipeline([
            ("tfidf", build_combined_vectorizer()),
            ("clf", CalibratedClassifierCV(
                LinearSVC(C=0.5, max_iter=2000, random_state=RANDOM_SEED)
            )),
        ]),
        "LogReg_Combined": Pipeline([
            ("tfidf", build_combined_vectorizer()),
            ("clf", LogisticRegression(
                max_iter=1000, C=1.0, solver="saga",
                n_jobs=-1, random_state=RANDOM_SEED,
            )),
        ]),
        "RandomForest": Pipeline([
            ("tfidf", build_tfidf_vectorizer()),
            ("clf", RandomForestClassifier(
                n_estimators=300, n_jobs=-1, random_state=RANDOM_SEED,
            )),
        ]),
    }
    if XGBOOST_AVAILABLE:
        pipes["XGBoost"] = Pipeline([
            ("tfidf", build_tfidf_vectorizer()),
            ("clf", XGBClassifier(
                n_estimators=300, learning_rate=0.1,
                max_depth=6, subsample=0.8,
                eval_metric="logloss",
                n_jobs=-1, random_state=RANDOM_SEED,
                verbosity=0,
            )),
        ])
    return pipes


# ─── Навчання та оцінка ───────────────────────────────────────────────────────

def train_and_evaluate(
    pipelines: dict[str, Pipeline],
    X_train: np.ndarray,
    y_train: np.ndarray,
    X_test: np.ndarray,
    y_test: np.ndarray,
) -> dict:
    """
    Навчає кожен pipeline і збирає метрики на тесті.
    Повертає dict: model_name → {метрики, y_pred, y_proba, train_sec}.
    """
    results = {}
    for name, pipe in pipelines.items():
        print(f"▶ {name}...", end="  ")
        t0 = time.perf_counter()
        pipe.fit(X_train, y_train)
        elapsed = time.perf_counter() - t0

        y_pred  = pipe.predict(X_test)
        y_proba = pipe.predict_proba(X_test)[:, 1]

        results[name] = {
            "accuracy":  accuracy_score(y_test, y_pred),
            "precision": precision_score(y_test, y_pred, zero_division=0),
            "recall":    recall_score(y_test, y_pred, zero_division=0),
            "f1":        f1_score(y_test, y_pred, zero_division=0),
            "roc_auc":   roc_auc_score(y_test, y_proba),
            "train_sec": elapsed,
            "y_pred":    y_pred,
            "y_proba":   y_proba,
        }
        print(
            f"F1={results[name]['f1']:.4f} | "
            f"AUC={results[name]['roc_auc']:.4f} | "
            f"{elapsed:.1f}с"
        )
    return results


def evaluate_trained_pipelines(
    pipelines: dict[str, Pipeline],
    X_eval: np.ndarray,
    y_eval: np.ndarray,
) -> dict:
    """
    Оцінює вже навчені pipeline-и на окремому наборі без повторного fit().
    Повертає структуру, сумісну з `metrics_dataframe`.
    """
    results = {}
    for name, pipe in pipelines.items():
        y_pred = pipe.predict(X_eval)
        y_proba = pipe.predict_proba(X_eval)[:, 1]
        results[name] = {
            "accuracy": accuracy_score(y_eval, y_pred),
            "precision": precision_score(y_eval, y_pred, zero_division=0),
            "recall": recall_score(y_eval, y_pred, zero_division=0),
            "f1": f1_score(y_eval, y_pred, zero_division=0),
            "roc_auc": roc_auc_score(y_eval, y_proba),
            "train_sec": 0.0,
            "y_pred": y_pred,
            "y_proba": y_proba,
        }
    return results


def metrics_dataframe(results: dict) -> pd.DataFrame:
    """Зводить скалярні метрики з results у відсортований DataFrame."""
    rows = [
        {
            "Модель":    name,
            "Accuracy":  v["accuracy"],
            "Precision": v["precision"],
            "Recall":    v["recall"],
            "F1":        v["f1"],
            "ROC-AUC":   v["roc_auc"],
            "Час (с)":   v["train_sec"],
        }
        for name, v in results.items()
    ]
    return (
        pd.DataFrame(rows)
        .set_index("Модель")
        .sort_values("F1", ascending=False)
    )


# ─── Sanity checks ────────────────────────────────────────────────────────────

def shuffle_sanity_check(
    pipeline: Pipeline,
    X_train: np.ndarray,
    y_train: np.ndarray,
    X_test: np.ndarray,
    y_test: np.ndarray,
    n_shuffles: int = 3,
    random_state: int = RANDOM_SEED,
) -> dict:
    """
    Перемішує y_train і перенавчає pipeline n_shuffles разів.
    Якщо немає leakage — F1 має бути близько до 0.5 (випадкове угадування).
    Якщо F1 залишається > 0.6 → можливий shortcut або витік даних.
    """
    from sklearn.base import clone

    rng = np.random.RandomState(random_state)
    f1s = []
    for _ in range(n_shuffles):
        y_shuffled = y_train.copy()
        rng.shuffle(y_shuffled)
        pipe_copy = clone(pipeline)
        pipe_copy.fit(X_train, y_shuffled)
        f1s.append(f1_score(y_test, pipe_copy.predict(X_test), zero_division=0))

    mean_f1 = float(np.mean(f1s))
    return {
        "f1_scores": f1s,
        "mean_f1":   mean_f1,
        "passed":    mean_f1 < 0.6,
    }


def metadata_baseline(
    df_train: pd.DataFrame,
    df_test: pd.DataFrame,
    label_col: str = "binary_label",
) -> dict:
    """
    Логістична регресія тільки на word_count + domain (без тексту).
    Якщо F1 > 0.7 — модель може вчитись на shortcut у метаданих, а не на тексті.
    """
    from sklearn.preprocessing import OneHotEncoder
    from sklearn.compose import ColumnTransformer

    ct = ColumnTransformer([
        ("domain",     OneHotEncoder(handle_unknown="ignore", sparse_output=False), ["domain"]),
        ("word_count", "passthrough", ["word_count"]),
    ])
    pipe = Pipeline([
        ("ct",  ct),
        ("clf", LogisticRegression(max_iter=500, random_state=RANDOM_SEED)),
    ])

    X_tr = df_train[["domain", "word_count"]]
    X_te = df_test[["domain", "word_count"]]
    y_tr = df_train[label_col].values
    y_te = df_test[label_col].values

    pipe.fit(X_tr, y_tr)
    y_pred  = pipe.predict(X_te)
    y_proba = pipe.predict_proba(X_te)[:, 1]

    return {
        "accuracy": accuracy_score(y_te, y_pred),
        "f1":       f1_score(y_te, y_pred, zero_division=0),
        "roc_auc":  roc_auc_score(y_te, y_proba),
        "y_pred":   y_pred,
        "y_proba":  y_proba,
    }


# ─── Збереження результатів ───────────────────────────────────────────────────

def save_results_json(
    results: dict,
    experiment_name: str,
    meta: Optional[dict] = None,
    results_dir: str | Path | None = None,
) -> Path:
    """
    Зберігає скалярні метрики у outputs/<version>/results/{experiment_name}.json.
    Формат:
        { "experiment": str, "meta": {...}, "models": { name: {metrics} } }
    """
    if results_dir is None:
        results_dir = Path(CFG.runtime_paths()["results_dir"])
    else:
        results_dir = Path(results_dir)

    results_dir.mkdir(parents=True, exist_ok=True)

    def _serialize(v):
        if isinstance(v, (np.floating, np.float32, np.float64)):
            return float(v)
        if isinstance(v, (np.integer,)):
            return int(v)
        return v

    payload = {
        "experiment": experiment_name,
        "meta": meta or {},
        "models": {
            name: {
                k: _serialize(val)
                for k, val in metrics.items()
                if k not in ("y_pred", "y_proba")
            }
            for name, metrics in results.items()
        },
    }
    out = results_dir / f"{experiment_name}.json"
    out.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Результати збережені: {out}")
    return out


# ─── Візуалізація ─────────────────────────────────────────────────────────────

def plot_confusion_matrices(
    results: dict,
    y_test: np.ndarray,
    target_names: list[str],
    save_path: Optional[str | Path] = None,
) -> None:
    """Матриці помилок для всіх моделей у ряд."""
    n = len(results)
    fig, axes = plt.subplots(1, n, figsize=(5 * n, 4))
    if n == 1:
        axes = [axes]
    for ax, (name, v) in zip(axes, results.items()):
        cm = confusion_matrix(y_test, v["y_pred"])
        ConfusionMatrixDisplay(cm, display_labels=target_names).plot(
            ax=ax, colorbar=False, cmap="Blues"
        )
        ax.set_title(name)
    plt.suptitle("Матриці помилок", fontsize=13, y=1.02)
    plt.tight_layout()
    if save_path:
        plt.savefig(save_path, bbox_inches="tight")
    plt.show()


def plot_roc_curves(
    results: dict,
    y_test: np.ndarray,
    title: str = "ROC-криві",
    save_path: Optional[str | Path] = None,
) -> None:
    """ROC-криві всіх моделей на одному графіку."""
    fig, ax = plt.subplots(figsize=(7, 6))
    colors = sns.color_palette("tab10", len(results))
    for color, (name, v) in zip(colors, results.items()):
        RocCurveDisplay.from_predictions(
            y_test, v["y_proba"],
            name=f"{name} (AUC={v['roc_auc']:.3f})",
            ax=ax, color=color,
        )
    ax.plot([0, 1], [0, 1], "k--", linewidth=1, label="Випадковий класифікатор")
    ax.set_title(title)
    ax.legend(loc="lower right", fontsize=9)
    plt.tight_layout()
    if save_path:
        plt.savefig(save_path, bbox_inches="tight")
    plt.show()


def plot_top_features(
    pipeline: Pipeline,
    model_name: str,
    top_n: int = 20,
    label_0: str = "Клас 0",
    label_1: str = "Клас 1",
    save_path: Optional[str | Path] = None,
) -> None:
    """
    Горизонтальний barplot топ-N токенів для лінійних моделей.
    label_1 = позитивний клас (коефіцієнт > 0).
    """
    try:
        features = top_features_by_class(pipeline, top_n=top_n)
    except ValueError:
        print(f"[{model_name}] важливість ознак недоступна для цього типу класифікатора.")
        return

    fig, axes = plt.subplots(1, 2, figsize=(14, max(5, top_n * 0.32)))

    def _bar(ax, pairs, title, color):
        names = np.array([name for name, _ in pairs])
        vals = np.array([score for _, score in pairs], dtype=float)
        order = np.argsort(np.abs(vals))
        ax.barh(names[order], np.abs(vals[order]), color=color, edgecolor="white")
        ax.set_title(title)
        ax.set_xlabel("|коефіцієнт|")

    _bar(axes[0], features["positive"], f"Топ-{top_n}: → {label_1}",  "tomato")
    _bar(axes[1], features["negative"], f"Топ-{top_n}: → {label_0}", "steelblue")

    fig.suptitle(f"Важливість ознак: {model_name} (dedup view)", fontsize=13)
    plt.tight_layout()
    if save_path:
        plt.savefig(save_path, bbox_inches="tight")
    plt.show()


def plot_metrics_bar(
    metrics_df: pd.DataFrame,
    title: str = "Порівняння моделей",
    save_path: Optional[str | Path] = None,
) -> None:
    """Grouped bar chart: моделі × метрики."""
    metric_cols = ["Accuracy", "Precision", "Recall", "F1", "ROC-AUC"]
    x = np.arange(len(metric_cols))
    width = 0.8 / len(metrics_df)
    colors = sns.color_palette("tab10", len(metrics_df))

    fig, ax = plt.subplots(figsize=(12, 5))
    for i, (model_name, row) in enumerate(metrics_df.iterrows()):
        offsets = x + (i - len(metrics_df) / 2 + 0.5) * width
        ax.bar(offsets, row[metric_cols].values,
               width=width, label=model_name, color=colors[i])

    ax.set_xticks(x)
    ax.set_xticklabels(metric_cols)
    ax.set_ylim(0, 1.05)
    ax.set_ylabel("Значення")
    ax.set_title(title)
    ax.legend()
    ax.axhline(0.5, color="gray", linestyle="--", linewidth=0.8, alpha=0.6)
    plt.tight_layout()
    if save_path:
        plt.savefig(save_path, bbox_inches="tight")
    plt.show()
