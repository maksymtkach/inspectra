"""
split_utils.py
Утиліти для побудови канонічних grouped split CSV для активного датасету.
"""

from __future__ import annotations

import json
from pathlib import Path

import pandas as pd
from sklearn.model_selection import GroupShuffleSplit


RANDOM_SEED = 42
VALIDATION_SIZE = 0.1
TEST_SIZE = 0.2

LABEL_ALIASES = {
    "human": "human",
    "ai_gemini": "gemini_generation",
    "ai_gpt": "gpt_generation",
    "ai_paraphrase": "gemini_paraphrase",
    "ai_humanized": "gemini_humanized",
}


def normalize_dataset_schema(df: pd.DataFrame) -> pd.DataFrame:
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
        out["word_count"] = pd.NA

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
            "Dataset schema is incompatible with split generation. "
            f"Missing columns after normalization: {missing}"
        )

    return out


def load_jsonl(path: Path) -> pd.DataFrame:
    records: list[dict] = []
    with path.open("r", encoding="utf-8") as handle:
        for line in handle:
            line = line.strip()
            if line:
                records.append(json.loads(line))
    return normalize_dataset_schema(pd.DataFrame(records))


def group_train_test_split(
    df: pd.DataFrame,
    group_col: str = "source_id",
    test_size: float = TEST_SIZE,
    random_state: int = RANDOM_SEED,
) -> tuple[pd.DataFrame, pd.DataFrame]:
    groups = df[group_col].values
    gss = GroupShuffleSplit(
        n_splits=1,
        test_size=test_size,
        random_state=random_state,
    )
    train_idx, test_idx = next(gss.split(df, groups=groups))
    train_df = df.iloc[train_idx].reset_index(drop=True)
    test_df = df.iloc[test_idx].reset_index(drop=True)

    overlap = set(train_df[group_col]) & set(test_df[group_col])
    if overlap:
        raise ValueError(
            f"Split generation failed: {len(overlap)} groups overlap between train and test."
        )
    return train_df, test_df


def build_split_manifest(
    df: pd.DataFrame,
    group_col: str = "source_id",
    val_size: float = VALIDATION_SIZE,
    test_size: float = TEST_SIZE,
    random_state: int = RANDOM_SEED,
) -> pd.DataFrame:
    if val_size <= 0 or test_size <= 0 or val_size + test_size >= 1:
        raise ValueError("Expected 0 < val_size, test_size and val_size + test_size < 1.")

    train_df, holdout_df = group_train_test_split(
        df=df,
        group_col=group_col,
        test_size=val_size + test_size,
        random_state=random_state,
    )
    relative_test_size = test_size / (val_size + test_size)
    val_df, test_df = group_train_test_split(
        df=holdout_df,
        group_col=group_col,
        test_size=relative_test_size,
        random_state=random_state + 1,
    )

    manifest = pd.concat(
        [
            train_df[["id", group_col]].assign(split="train"),
            val_df[["id", group_col]].assign(split="validation"),
            test_df[["id", group_col]].assign(split="test"),
        ],
        ignore_index=True,
    )
    return (
        manifest.rename(columns={group_col: "source_id"})
        .sort_values(["split", "source_id", "id"])
        .reset_index(drop=True)
    )


def build_source_coverage(df: pd.DataFrame) -> pd.DataFrame:
    coverage = (
        df.groupby(["source_id", "label", "domain"], dropna=False)
        .size()
        .reset_index(name="row_count")
        .sort_values(["source_id", "label", "domain"])
        .reset_index(drop=True)
    )
    return coverage


def export_label_csvs(df: pd.DataFrame, split_dir: Path) -> dict[str, int]:
    base_cols = ["id", "source_id", "label", "domain", "word_count", "text"]
    exported_rows: dict[str, int] = {}
    for label, subset in df.groupby("label", sort=True):
        out_path = split_dir / f"{label}.csv"
        extra_cols = [c for c in subset.columns if c not in base_cols]
        subset[base_cols + extra_cols].to_csv(out_path, index=False)
        exported_rows[str(label)] = int(len(subset))
    return exported_rows


def write_manifest_outputs(manifest: pd.DataFrame, split_dir: Path) -> None:
    manifest_path = split_dir / "split_manifest.csv"
    validation_path = split_dir / "validation_holdout.csv"
    test_path = split_dir / "test_holdout.csv"
    manifest.to_csv(manifest_path, index=False)
    manifest[manifest["split"] == "validation"].to_csv(validation_path, index=False)
    manifest[manifest["split"] == "test"].to_csv(test_path, index=False)


def infer_previous_manifest(dataset_path: Path) -> Path | None:
    summary_path = dataset_path.with_name(f"{dataset_path.stem}_build_summary.json")
    if not summary_path.exists():
        return None

    summary = json.loads(summary_path.read_text(encoding="utf-8"))
    source_dataset = summary.get("source_dataset")
    if not source_dataset:
        return None

    root = dataset_path.parent.parent.parent
    source_path = root / source_dataset
    source_version = source_path.stem.replace("dataset_", "")
    manifest_path = root / "data" / "derived" / "splits" / source_version / "split_manifest.csv"
    if manifest_path.exists():
        return manifest_path
    return None


def prune_manifest_to_dataset(df: pd.DataFrame, base_manifest_path: Path) -> pd.DataFrame:
    manifest = pd.read_csv(base_manifest_path)
    current_ids = set(df["id"].astype(str))
    current_sources = set(df["source_id"].astype(str))

    pruned = manifest[manifest["id"].astype(str).isin(current_ids)].copy()
    if len(pruned) != len(df):
        raise ValueError(
            "Pruned manifest row count does not match dataset rows: "
            f"{len(pruned)} != {len(df)}"
        )
    if set(pruned["source_id"].astype(str)) != current_sources:
        raise ValueError("Pruned manifest source_id set does not match dataset source_id set.")

    return pruned.sort_values(["split", "source_id", "id"]).reset_index(drop=True)


def materialize_splits(
    dataset_path: Path,
    split_dir: Path,
    base_manifest_path: Path | None = None,
) -> dict[str, int | str]:
    df = load_jsonl(dataset_path)
    split_dir.mkdir(parents=True, exist_ok=True)

    inferred_manifest = base_manifest_path or infer_previous_manifest(dataset_path)
    if inferred_manifest is not None:
        manifest = prune_manifest_to_dataset(df, inferred_manifest)
        strategy = "pruned_previous_manifest"
        base_manifest = str(inferred_manifest)
    else:
        manifest = build_split_manifest(df)
        strategy = "fresh_group_shuffle_split"
        base_manifest = ""

    export_label_csvs(df, split_dir)
    coverage = build_source_coverage(df)
    coverage_path = split_dir / "source_coverage.csv"
    coverage.to_csv(coverage_path, index=False)
    write_manifest_outputs(manifest, split_dir)

    return {
        "rows": int(len(df)),
        "unique_source_ids": int(df["source_id"].nunique()),
        "coverage_rows": int(len(coverage)),
        "manifest_rows": int(len(manifest)),
        "validation_rows": int((manifest["split"] == "validation").sum()),
        "test_rows": int((manifest["split"] == "test").sum()),
        "split_dir": str(split_dir),
        "strategy": strategy,
        "base_manifest": base_manifest,
    }
