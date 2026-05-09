"""
project_config.py
Єдина конфігурація runtime для датасету та директорій артефактів.
"""

from __future__ import annotations

import os
import re
from functools import lru_cache
from pathlib import Path


ROOT = Path(__file__).resolve().parent.parent
CONFIG_DIR = ROOT / "config"
RUNTIME_ENV = CONFIG_DIR / "runtime.env"


def _parse_env_file(path: Path) -> dict[str, str]:
    if not path.exists():
        return {}

    values: dict[str, str] = {}
    for raw_line in path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        values[key.strip()] = value.strip().strip("\"'")
    return values


@lru_cache(maxsize=1)
def file_env() -> dict[str, str]:
    return _parse_env_file(RUNTIME_ENV)


def env(name: str, default: str | None = None) -> str | None:
    return os.environ.get(name) or file_env().get(name) or default


def resolve_path(value: str | Path) -> Path:
    path = Path(value)
    if not path.is_absolute():
        path = ROOT / path
    return path.resolve()


def infer_dataset_version(dataset_path: Path) -> str:
    match = re.search(r"dataset_(v\d+)", dataset_path.name)
    if match:
        return match.group(1)
    return "current"


def runtime_paths() -> dict[str, Path | str]:
    dataset_path = resolve_path(env("ML_DATASET_PATH", "data/dataset.jsonl"))
    dataset_version = env("ML_DATASET_VERSION", infer_dataset_version(dataset_path))
    summary_version = env("ML_SUMMARY_VERSION", dataset_version)
    output_version = env("ML_OUTPUT_VERSION", summary_version)
    output_root = resolve_path(env("ML_OUTPUT_ROOT", f"outputs/{output_version}"))

    paths = {
        "root": ROOT,
        "config_dir": CONFIG_DIR,
        "dataset_path": dataset_path,
        "dataset_version": dataset_version,
        "output_version": output_version,
        "output_root": output_root,
        "results_dir": resolve_path(
            env("ML_RESULTS_DIR", str(output_root / "results"))
        ),
        "plots_dir": resolve_path(
            env("ML_PLOTS_DIR", str(output_root / "plots"))
        ),
        "split_dir": resolve_path(
            env("ML_SPLIT_DIR", f"data/derived/splits/{dataset_version}")
        ),
        "summary_dir": resolve_path(
            env("ML_SUMMARY_DIR", str(output_root / "summary"))
        ),
        "summary_version": summary_version,
        "archive_dir": resolve_path(env("ML_ARCHIVE_DIR", "archive")),
    }
    return paths


def ensure_runtime_dirs() -> dict[str, Path | str]:
    paths = runtime_paths()
    for key in ("results_dir", "plots_dir", "split_dir", "summary_dir", "archive_dir"):
        Path(paths[key]).mkdir(parents=True, exist_ok=True)
    return paths
