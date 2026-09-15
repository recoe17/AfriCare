#!/usr/bin/env python3
"""Phase 4E held-out evaluation & LR vs DT comparison.

Usage (from ml/):
  source .venv/bin/activate
  PYTHONPATH=src python scripts/evaluate_models.py

Loads existing Phase 4C/4D artefacts. Does NOT retrain.
Does NOT optimize thresholds. Does NOT write RiskAssessment/RiskPrediction.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))

from evaluation.evaluate import evaluate_all  # noqa: E402


def main() -> int:
    payload = evaluate_all()
    print(json.dumps(payload["summary"], indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(main())
