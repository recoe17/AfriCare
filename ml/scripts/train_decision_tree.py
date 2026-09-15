#!/usr/bin/env python3
"""Train Phase 4D Decision Tree baselines for all approved diseases.

Usage (from ml/):
  source .venv/bin/activate
  PYTHONPATH=src python scripts/train_decision_tree.py

Does NOT use the held-out test set.
Does NOT compare to Logistic Regression (Phase 4E).
Does NOT modify Phase 4C LR artefacts.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))

from training.decision_tree import train_all_decision_trees  # noqa: E402


def main() -> int:
    payload = train_all_decision_trees()
    print(json.dumps(payload["summary"], indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(main())
