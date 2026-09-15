#!/usr/bin/env python3
"""Train Phase 4C Logistic Regression baselines for all approved diseases.

Usage (from ml/):
  source .venv/bin/activate
  PYTHONPATH=src python scripts/train_logistic_regression.py

Does NOT use the held-out test set.
Does NOT train Decision Trees.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))

from training.logistic_regression import train_all_logistic_regression  # noqa: E402


def main() -> int:
    payload = train_all_logistic_regression()
    print(json.dumps(payload["summary"], indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(main())
