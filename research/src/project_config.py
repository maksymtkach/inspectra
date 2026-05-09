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
    version = env("ML_VERSION", "v9")
    dataset_path = resolve_path(f"data/datasets/dataset_{version}.jsonl")
    output_root = resolve_path(f"outputs/{version}")

    paths = {
        "root": ROOT,
        "config_dir": CONFIG_DIR,
        "dataset_path": dataset_path,
        "dataset_version": version,
        "output_version": version,
        "output_root": output_root,
        "results_dir": output_root / "results",
        "plots_dir": output_root / "plots",
        "split_dir": resolve_path(f"data/derived/splits/{version}"),
        "summary_dir": output_root / "summary",
        "summary_version": version,
        "archive_dir": resolve_path("archive"),
    }
    return paths


def ensure_runtime_dirs() -> dict[str, Path | str]:
    paths = runtime_paths()
    for key in ("results_dir", "plots_dir", "split_dir", "summary_dir", "archive_dir"):
        Path(paths[key]).mkdir(parents=True, exist_ok=True)
    return paths
