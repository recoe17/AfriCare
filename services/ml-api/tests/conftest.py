"""Shared helpers for ML API tests."""

from __future__ import annotations

import os
from pathlib import Path

# Ensure settings pick up test token before app import in each test module.
os.environ.setdefault("ML_API_SERVICE_TOKEN", "test-ml-service-token-phase4g")
os.environ.setdefault(
    "AFRICARE_ML_ROOT",
    str(Path(__file__).resolve().parents[3] / "ml"),
)
os.environ.setdefault("RATE_LIMIT_ENABLED", "false")

TEST_TOKEN = os.environ["ML_API_SERVICE_TOKEN"]


def auth_headers(**extra: str) -> dict[str, str]:
    headers = {"X-ML-Service-Token": TEST_TOKEN}
    headers.update(extra)
    return headers
