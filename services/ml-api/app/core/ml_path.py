"""Ensure Phase 4F registry modules are importable from the ML research tree."""

from __future__ import annotations

import os
import sys
from pathlib import Path

_configured = False


def ensure_ml_research_path(ml_root: str | Path | None = None) -> Path:
    """
    Add ``<ml_root>/src`` to ``sys.path`` once so ``registry`` / ``common`` import.

    Does not load models. Safe to call from app startup and tests.
    """
    global _configured
    root = Path(ml_root or os.environ.get("AFRICARE_ML_ROOT", "")).resolve()
    if not str(root) or not root.exists():
        # Fallback: repo/ml from services/ml-api/app/core/
        root = Path(__file__).resolve().parents[4] / "ml"
    src = root / "src"
    if not src.exists():
        raise RuntimeError(f"AfriCare ML research src not found: {src}")
    src_str = str(src)
    if src_str not in sys.path:
        sys.path.insert(0, src_str)
    os.environ.setdefault("AFRICARE_ML_ROOT", str(root))
    _configured = True
    return root
