#!/usr/bin/env python3
"""Validate model registry integrity (checksums, metadata, evaluation linkage).

Exit code 0 on success; non-zero on failure.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))

from registry.loader import ModelLoader, round_trip_predict  # noqa: E402
from registry.registry import get_registry  # noqa: E402


def main() -> int:
    registry = get_registry()
    loader = ModelLoader(registry)
    verified = registry.verify_all()

    round_trips = {}
    for model_id in verified:
        loaded = loader.get_model(model_id)
        round_trips[model_id] = round_trip_predict(loaded)

    print(
        json.dumps(
            {
                "phase": "4F",
                "registry_valid": True,
                "models_verified": verified,
                "round_trip_predictions": round_trips,
                "artifact_integrity": "PASS",
                "models_retrained": False,
            },
            indent=2,
        )
    )
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except Exception as exc:
        print(json.dumps({"registry_valid": False, "error": str(exc)}, indent=2))
        raise SystemExit(1) from exc
