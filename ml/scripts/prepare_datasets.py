#!/usr/bin/env python3
"""Run Phase 4B preparation for approved diseases.

Usage (from ml/):
  source .venv/bin/activate
  PYTHONPATH=src python scripts/prepare_datasets.py
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))

from preprocessing.prepare import prepare_all  # noqa: E402


def main() -> int:
    payload = prepare_all()
    print(json.dumps(payload["summary"], indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(main())
