#!/usr/bin/env python3
"""Build ml/models/model_registry.json from existing Phase 4C/4D artefacts.

Does NOT retrain models. Does NOT overwrite joblib artefacts.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))

from registry.build import build_model_registry  # noqa: E402


def main() -> int:
    registry = build_model_registry(write=True)
    print(
        json.dumps(
            {
                "phase": registry["phase"],
                "registry_version": registry["registry_version"],
                "models_registered": [m["model_id"] for m in registry["models"]],
                "path": "models/model_registry.json",
            },
            indent=2,
        )
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
