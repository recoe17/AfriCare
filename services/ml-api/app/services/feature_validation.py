"""Validate request features against a registered model contract."""

from __future__ import annotations

import math
from typing import Any

from app.core.config import get_settings


class FeatureValidationError(ValueError):
    """Invalid feature vector for the registered model schema."""


def validate_features_against_contract(
    features: dict[str, Any],
    *,
    expected_features: list[str],
    numeric_features: list[str] | None = None,
) -> dict[str, float | int]:
    """
    Strict feature validation.

    - exact key set match (no missing, no unexpected)
    - numeric types only (int/float; bool rejected)
    - finite values
    - optional string rejection for non-categorical schemas
    """
    settings = get_settings()
    if len(features) > settings.max_feature_count:
        raise FeatureValidationError(
            f"Too many features (max {settings.max_feature_count})."
        )

    expected = list(expected_features)
    expected_set = set(expected)
    actual_set = set(features.keys())

    missing = sorted(expected_set - actual_set)
    unexpected = sorted(actual_set - expected_set)
    if missing or unexpected:
        parts = []
        if missing:
            parts.append(f"missing={missing}")
        if unexpected:
            parts.append(f"unexpected={unexpected}")
        raise FeatureValidationError("Feature schema mismatch: " + "; ".join(parts))

    numeric_set = set(numeric_features or expected)
    cleaned: dict[str, float | int] = {}

    for name in expected:
        value = features[name]
        if isinstance(value, bool):
            raise FeatureValidationError(f"Feature {name!r} must not be boolean")
        if isinstance(value, str):
            if len(value) > settings.max_categorical_string_length:
                raise FeatureValidationError(
                    f"Feature {name!r} exceeds max string length"
                )
            # Research schemas for registered models are numeric; reject strings.
            raise FeatureValidationError(
                f"Feature {name!r} must be numeric for the registered model schema"
            )
        if not isinstance(value, (int, float)):
            raise FeatureValidationError(
                f"Feature {name!r} has invalid type {type(value).__name__}"
            )
        number = float(value)
        if not math.isfinite(number):
            raise FeatureValidationError(f"Feature {name!r} must be a finite number")
        # Preserve ints when they were ints (helps categorical ordinals).
        if isinstance(value, int):
            cleaned[name] = value
        else:
            cleaned[name] = number
        if name not in numeric_set and name in expected_set:
            # Still allow numeric encoding of categorical research features.
            pass

    return cleaned
