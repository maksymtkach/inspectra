"""
conftest.py — pytest configuration and shared stubs for apps/model tests.

Heavy-weight model loading (RoBERTa/joblib) is mocked at the module level
so tests can import inference_api without touching the filesystem or GPU.
"""
import sys
import types
from pathlib import Path
from unittest.mock import MagicMock

# ─── Ensure inference_api's src/ directory is importable ─────────────────────
SRC_DIR = Path(__file__).resolve().parent.parent / "src"
RESEARCH_SRC = Path(__file__).resolve().parent.parent.parent.parent / "research" / "src"
for p in [str(SRC_DIR), str(RESEARCH_SRC)]:
    if p not in sys.path:
        sys.path.insert(0, p)

# ─── Stub project_config before importing anything else ──────────────────────
_cfg_stub = types.ModuleType("project_config")
_cfg_stub.env = lambda name, default=None: default  # type: ignore[attr-defined]
_cfg_stub.ensure_runtime_dirs = lambda: {  # type: ignore[attr-defined]
    "results_dir": "/tmp/fake_results",
    "dataset_path": "/tmp/fake_dataset.jsonl",
    "dataset_version": "v0",
}
_cfg_stub.runtime_paths = lambda: {"results_dir": "/tmp/fake_results"}  # type: ignore[attr-defined]
_cfg_stub.resolve_path = lambda p: Path(p)  # type: ignore[attr-defined]
sys.modules.setdefault("project_config", _cfg_stub)

# ─── Stub ml_utils to avoid pandas/sklearn import at module level ─────────────
_ml_stub = types.ModuleType("ml_utils")
_ml_stub.clean_text = lambda text: text.lower().strip()  # type: ignore[attr-defined]
_ml_stub.robust_normalize = lambda text: text  # type: ignore[attr-defined]
sys.modules.setdefault("ml_utils", _ml_stub)

# ─── Stub roberta_inference (avoids torch/transformers import) ────────────────
_roberta_stub = types.ModuleType("roberta_inference")
_roberta_stub.is_available = lambda: False  # type: ignore[attr-defined]
_roberta_stub.predict = MagicMock(return_value={"ai_score": 0.5, "human_score": 0.5, "predicted_class": "human"})  # type: ignore[attr-defined]
sys.modules.setdefault("roberta_inference", _roberta_stub)

# ─── Patch joblib.load to avoid loading real model files ─────────────────────
# Use real joblib (sklearn needs joblib.Parallel internally), just mock load/dump
import joblib as _real_joblib  # noqa: E402
_real_joblib.load = MagicMock()
_real_joblib.dump = MagicMock()
