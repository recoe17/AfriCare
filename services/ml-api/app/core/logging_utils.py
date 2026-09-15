"""Structured logging helpers — never log secrets or patient-level data."""

from __future__ import annotations

import logging
import time
from typing import Any

logger = logging.getLogger("africare.ml_api")


def log_inference_event(
    *,
    correlation_id: str,
    model_id: str | None,
    algorithm: str | None = None,
    disease: str | None = None,
    success: bool,
    latency_ms: float,
    error_category: str | None = None,
) -> None:
    payload: dict[str, Any] = {
        "event": "inference",
        "correlation_id": correlation_id,
        "model_id": model_id,
        "algorithm": algorithm,
        "disease": disease,
        "success": success,
        "latency_ms": round(latency_ms, 3),
        "error_category": error_category,
    }
    if success:
        logger.info("inference_ok %s", payload)
    else:
        logger.warning("inference_fail %s", payload)


class Timer:
    def __init__(self) -> None:
        self._start = time.perf_counter()

    def elapsed_ms(self) -> float:
        return (time.perf_counter() - self._start) * 1000.0
