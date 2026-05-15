"""
Ensemble Eval Tool — локальний HTTP-сервер для тестування AI-детектора.

Запуск (з кореня репо):
    cd research && .venv/bin/python ../tools/ensemble_eval/server.py
"""
from __future__ import annotations

import json
import os
import re
import sys
import unicodedata
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

# ── Шляхи ─────────────────────────────────────────────────────────────────────
_TOOL_DIR    = Path(__file__).resolve().parent
_REPO_ROOT   = _TOOL_DIR.parent.parent
_RESEARCH    = _REPO_ROOT / "research"
_SRC         = _RESEARCH / "src"
_MODEL_SRC   = _REPO_ROOT / "apps" / "model" / "src"
_PUBLIC      = _TOOL_DIR / "public"

# Перевіряємо що запуск відбувся з research/
if Path.cwd().name != "research":
    target = _RESEARCH
    print(f"[setup] chdir → {target}")
    os.chdir(target)

for p in [str(_SRC), str(_MODEL_SRC)]:
    if p not in sys.path:
        sys.path.insert(0, p)

PORT = 3132

# macOS: torch + fork (used by multiprocessing.resource_tracker) is unsafe.
# Set multiprocessing start method to 'fork' before any imports to prevent
# resource_tracker from spawning a separate process that crashes the server.
import multiprocessing
try:
    multiprocessing.set_start_method("fork")
except RuntimeError:
    pass  # already set

import os
os.environ["LOKY_MAX_CPU_COUNT"] = "1"
os.environ["TOKENIZERS_PARALLELISM"] = "false"
os.environ["OMP_NUM_THREADS"] = "1"


# ── JSON encoder для numpy типів ──────────────────────────────────────────────
import json as _json

class _NumpyEncoder(_json.JSONEncoder):
    def default(self, obj):
        try:
            import numpy as np
            if isinstance(obj, (np.integer,)):       return int(obj)
            if isinstance(obj, (np.floating,)):      return float(obj)
            if isinstance(obj, (np.bool_,)):         return bool(obj)
            if isinstance(obj, (np.ndarray,)):       return obj.tolist()
        except ImportError:
            pass
        return super().default(obj)


def _dumps(data: dict) -> bytes:
    return _json.dumps(data, cls=_NumpyEncoder, ensure_ascii=False).encode("utf-8")

# ── Ініціалізація моделей ──────────────────────────────────────────────────────
print("[boot] Завантаження inference API...", flush=True)
try:
    import inference_api as IA
    import ml_utils as U
    import joblib as _joblib

    # ── Sklearn compatibility patch ──────────────────────────────────────────
    # Models saved with older sklearn may lack `multi_class` on LogisticRegression.
    # Patch each loaded bundle in-place before first use.
    def _patch_lr(pipe):
        try:
            from sklearn.linear_model import LogisticRegression
            clf = pipe.named_steps.get("clf")
            if isinstance(clf, LogisticRegression) and not hasattr(clf, "multi_class"):
                clf.multi_class = "auto"
        except Exception:
            pass

    _orig_load = _joblib.load
    def _patched_load(path, *args, **kwargs):
        bundle = _orig_load(path, *args, **kwargs)
        if isinstance(bundle, dict) and "pipeline" in bundle:
            _patch_lr(bundle["pipeline"])
        return bundle
    _joblib.load = _patched_load

    # Pre-load all TF-IDF models (trigger patching now, not on first request)
    for task in IA.TASK_SPECS:
        try:
            IA.load_task_bundle(task.slug)
            print(f"[boot]   {task.slug} OK", flush=True)
        except Exception as e:
            print(f"[boot]   {task.slug} WARN: {e}", flush=True)

    # Pre-load RoBERTa BEFORE server starts (lazy load inside HTTP handler
    # corrupts socket state on macOS)
    try:
        import roberta_inference as RB
        RB._load_model()
        print(f"[boot]   roberta: {'OK' if RB.is_available() else 'unavailable — ' + str(RB.load_error())}", flush=True)
    except Exception as e:
        print(f"[boot]   roberta WARN: {e}", flush=True)

    # Warm-up: run one dummy prediction to JIT-compile everything
    print("[boot] Warm-up inference...", flush=True)
    try:
        import joblib as _jbl
        with _jbl.parallel_backend("sequential"):
            _warmup = IA.predict_ensemble("Тестовий текст для ініціалізації моделей. Таким чином важливо підкреслити роль технологій.")
        print(f"[boot] Warm-up OK: {_warmup.get('verdict')}", flush=True)
    except Exception as e:
        import traceback; traceback.print_exc()
        print(f"[boot] Warm-up WARN: {e}", flush=True)

    _MODELS_READY = True
    _MODELS_ERROR = None
    print("[boot] inference_api OK", flush=True)
except Exception as exc:
    import traceback; traceback.print_exc()
    _MODELS_READY = False
    _MODELS_ERROR = str(exc)
    print(f"[boot] ПОМИЛКА: {exc}", flush=True)

# ── Стриппер структурних артефактів ───────────────────────────────────────────
_STRUCT_HEADER_RE = re.compile(
    r"^("
    r"реферат\s*(на\s*тему)?[\s:«\"]*[^\n]*\n?"
    r"|тема\s*[:«\"]\s*[^\n]*\n?"
    r"|назва\s*(роботи|теми)\s*[:«\"]\s*[^\n]*\n?"
    r"|виконав[аи]?\s*[:—]\s*[^\n]*\n?"
    r"|перевірив[аи]?\s*[:—]\s*[^\n]*\n?"
    r"|вчитель\s*[:—]\s*[^\n]*\n?"
    r"|клас\s*[:—]\s*[^\n]*\n?"
    r"|навчальний\s+заклад\s*[:—]\s*[^\n]*\n?"
    r"|план\s*[:.\n]"
    r"|зміст\s*[:.\n]"
    r")",
    re.IGNORECASE | re.MULTILINE,
)

_TOC_LINE_RE = re.compile(
    r"^(\d+[\.\)]\s+\S.{0,60}\.\s*\d+\s*$)", re.MULTILINE
)

def strip_artifacts(text: str) -> tuple[str, list[str]]:
    """
    Видаляє структурні заголовки і зміст з початку тексту.
    Повертає (очищений текст, список видалених фрагментів).
    """
    removed: list[str] = []
    original = text

    # 1. Прибираємо провідні рядки що є структурними маркерами
    lines = text.split("\n")
    clean_lines: list[str] = []
    header_done = False
    for line in lines:
        if not header_done:
            stripped = line.strip()
            if not stripped:
                continue
            if _STRUCT_HEADER_RE.match(stripped + "\n"):
                removed.append(line)
                continue
            # Рядок без розділових знаків і < 12 слів — можливо заголовок
            words = stripped.split()
            if (
                len(words) <= 12
                and not any(c in stripped for c in ".!?,;")
                and stripped == stripped.upper()  # all caps заголовок
            ):
                removed.append(line)
                continue
            header_done = True
        clean_lines.append(line)

    text = "\n".join(clean_lines).strip()

    # 2. Прибираємо блок змісту (рядки типу "1. Вступ............. 3")
    toc_block: list[str] = []
    non_toc: list[str] = []
    in_toc = False
    for line in text.split("\n"):
        if _TOC_LINE_RE.match(line):
            in_toc = True
            toc_block.append(line)
        elif in_toc and not line.strip():
            toc_block.append(line)
        else:
            in_toc = False
            non_toc.append(line)

    if len(toc_block) >= 3:
        removed.extend(toc_block)
        text = "\n".join(non_toc).strip()

    if text != original:
        pass  # stripped something

    return text, removed


# ── HTTP сервер ────────────────────────────────────────────────────────────────
_MIME = {
    ".html": "text/html; charset=utf-8",
    ".js":   "application/javascript",
    ".css":  "text/css",
}


class Handler(BaseHTTPRequestHandler):
    def log_message(self, fmt, *args):  # мовчати про запити статики
        if self.path.startswith("/api"):
            print(f"  {self.address_string()} {fmt % args}")

    def _send_json(self, data: dict, status: int = 200):
        body = _dumps(data)
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def _send_file(self, path: Path):
        try:
            content = path.read_bytes()
            mime = _MIME.get(path.suffix, "text/plain")
            self.send_response(200)
            self.send_header("Content-Type", mime)
            self.send_header("Content-Length", str(len(content)))
            self.end_headers()
            self.wfile.write(content)
        except FileNotFoundError:
            self.send_response(404)
            self.end_headers()

    def _read_json_body(self) -> dict:
        length = int(self.headers.get("Content-Length", 0))
        return json.loads(self.rfile.read(length) or b"{}")

    def do_OPTIONS(self):
        self.send_response(204)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET,POST,OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.end_headers()

    def do_GET(self):
        path = self.path.split("?")[0]

        if path == "/api/health":
            return self._send_json({
                "ready": _MODELS_READY,
                "error": _MODELS_ERROR,
            })

        if path == "/" or path == "/index.html":
            return self._send_file(_PUBLIC / "index.html")

        return self._send_file(_PUBLIC / path.lstrip("/"))

    def do_POST(self):
        if self.path == "/api/predict":
            body = self._read_json_body()
            text = body.get("text", "").strip()
            do_strip = bool(body.get("strip_artifacts", False))

            if not text:
                return self._send_json({"error": "Порожній текст"}, 400)
            if not _MODELS_READY:
                return self._send_json({"error": _MODELS_ERROR}, 503)

            stripped_lines: list[str] = []
            if do_strip:
                text, stripped_lines = strip_artifacts(text)

            try:
                import joblib as _jbl
                with _jbl.parallel_backend("sequential"):
                    result = IA.predict_ensemble(text)
                result["stripped_lines"] = stripped_lines
            except Exception as exc:
                import traceback; traceback.print_exc()
                return self._send_json({"error": str(exc)}, 500)

            try:
                body = _dumps(result)
            except Exception as exc:
                import traceback; traceback.print_exc()
                return self._send_json({"error": f"Serialization failed: {exc}"}, 500)

            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return

        if self.path == "/api/normalize":
            body = self._read_json_body()
            text = body.get("text", "")
            do_strip = bool(body.get("strip_artifacts", False))
            stripped: list[str] = []
            if do_strip:
                text, stripped = strip_artifacts(text)
            normalized = U.robust_normalize(text) if _MODELS_READY else text
            return self._send_json({
                "normalized": normalized,
                "stripped_lines": stripped,
                "char_diff": len(body.get("text", "")) - len(normalized),
            })

        self.send_response(404)
        self.end_headers()


def main():
    server = HTTPServer(("localhost", PORT), Handler)
    print(f"\n  Ensemble Eval Tool → http://localhost:{PORT}")
    print(f"  Models: {'OK' if _MODELS_READY else 'ERROR — ' + str(_MODELS_ERROR)}\n")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\n  Зупинено.")


if __name__ == "__main__":
    main()
