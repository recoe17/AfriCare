"""Model ID validation and path-safety guards."""

from __future__ import annotations

import re

from registry.exceptions import RegistrySecurityError

MODEL_ID_PATTERN = re.compile(r"^[A-Z0-9]+(?:-[A-Z0-9]+)*$")


def validate_model_id(model_id: str) -> str:
    if not model_id or not isinstance(model_id, str):
        raise RegistrySecurityError("Model ID must be a non-empty string")
    if ".." in model_id or "/" in model_id or "\\" in model_id:
        raise RegistrySecurityError(f"Invalid model ID (path traversal rejected): {model_id!r}")
    if not MODEL_ID_PATTERN.match(model_id):
        raise RegistrySecurityError(f"Invalid model ID format: {model_id!r}")
    return model_id
