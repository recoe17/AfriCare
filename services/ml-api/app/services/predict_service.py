"""Inference orchestration using Phase 4F ModelRegistry / ModelLoader."""

from __future__ import annotations

from typing import Any

import pandas as pd

from app.core.config import get_settings
from app.core.ml_path import ensure_ml_research_path
from app.schemas.predict import PredictResponse
from app.services.feature_validation import FeatureValidationError, validate_features_against_contract

# Statuses permitted for research/integration inference (not production).
_ALLOWED_STATUSES = frozenset({"CANDIDATE", "RESEARCH_BASELINE", "VALIDATED"})


class InferenceError(Exception):
    def __init__(self, message: str, *, category: str, http_status: int) -> None:
        super().__init__(message)
        self.category = category
        self.http_status = http_status
        self.message = message


_loader = None


def get_model_loader():
    global _loader
    settings = get_settings()
    ensure_ml_research_path(settings.africare_ml_root)

    # Patch common.paths.ml_root if needed — registry uses common.paths.ml_root()
    from common import paths as common_paths  # noqa: WPS433

    ml_root = settings.africare_ml_root
    if str(common_paths.ml_root()) != str(ml_root):
        # Override ml_root resolution for container/local path flexibility.
        common_paths.ml_root = lambda: __import__("pathlib").Path(ml_root)  # type: ignore[method-assign]

    from registry.loader import ModelLoader  # noqa: WPS433
    from registry.registry import ModelRegistry  # noqa: WPS433

    if _loader is None:
        registry = ModelRegistry()
        registry.reload()
        _loader = ModelLoader(registry)
    return _loader


def reset_loader_for_tests() -> None:
    global _loader
    _loader = None


def run_prediction(
    *,
    model_id: str,
    features: dict[str, Any],
    correlation_id: str,
) -> PredictResponse:
    from registry.exceptions import (  # noqa: WPS433
        RegistryContractError,
        RegistryIntegrityError,
        RegistryNotFoundError,
        RegistrySecurityError,
    )

    try:
        loader = get_model_loader()
    except Exception as exc:  # noqa: BLE001
        raise InferenceError(
            "Model registry is unavailable.",
            category="registry_unavailable",
            http_status=503,
        ) from exc

    try:
        entry = loader.get_entry(model_id)
    except RegistrySecurityError as exc:
        raise InferenceError(
            "Invalid model_id.",
            category="invalid_model_id",
            http_status=400,
        ) from exc
    except RegistryNotFoundError as exc:
        raise InferenceError(
            "Unknown model_id.",
            category="unknown_model",
            http_status=404,
        ) from exc

    status = entry.get("status")
    if status == "RETIRED":
        raise InferenceError(
            "Model is retired and cannot be used for inference.",
            category="model_retired",
            http_status=403,
        )
    if status not in _ALLOWED_STATUSES:
        raise InferenceError(
            "Model status does not permit inference.",
            category="model_status",
            http_status=403,
        )

    contract = entry.get("contract") or {}
    expected = list(contract.get("input_features") or entry["input_features"]["research"])
    numeric = list(entry.get("input_features", {}).get("numeric") or expected)

    try:
        cleaned = validate_features_against_contract(
            features,
            expected_features=expected,
            numeric_features=numeric,
        )
    except FeatureValidationError as exc:
        raise InferenceError(
            str(exc),
            category="feature_validation",
            http_status=422,
        ) from exc

    try:
        loaded = loader.get_model(model_id)
    except RegistryIntegrityError as exc:
        raise InferenceError(
            "Model artifact integrity verification failed.",
            category="integrity_failure",
            http_status=503,
        ) from exc
    except RegistryContractError as exc:
        raise InferenceError(
            "Model contract validation failed.",
            category="contract_failure",
            http_status=503,
        ) from exc
    except RegistryNotFoundError as exc:
        raise InferenceError(
            "Unknown model_id.",
            category="unknown_model",
            http_status=404,
        ) from exc
    except RegistrySecurityError as exc:
        raise InferenceError(
            "Invalid model_id.",
            category="invalid_model_id",
            http_status=400,
        ) from exc

    # Cross-check disease/algorithm from registry (model_id is source of truth).
    algorithm = loaded.entry["algorithm"]
    disease = loaded.entry["disease"]
    threshold = float(loaded.contract["classification_threshold"])
    positive_class = int(loaded.contract["positive_class"])

    X = pd.DataFrame([cleaned], columns=expected)
    try:
        proba = loaded.pipeline.predict_proba(X)
        classes = list(loaded.pipeline.named_steps["classifier"].classes_)
        if positive_class not in classes:
            raise RegistryContractError("Positive class missing from classifier")
        pos_idx = classes.index(positive_class)
        risk_probability = float(proba[0, pos_idx])
    except Exception as exc:  # noqa: BLE001
        raise InferenceError(
            "Inference failed.",
            category="inference_failure",
            http_status=500,
        ) from exc

    if not (0.0 <= risk_probability <= 1.0):
        raise InferenceError(
            "Invalid probability produced by model.",
            category="inference_failure",
            http_status=500,
        )

    # Classification from registry threshold — never client-supplied.
    risk_class = 1 if risk_probability >= threshold else 0

    target = loaded.entry.get("target_definition") or {}
    return PredictResponse(
        model_id=loaded.model_id,
        algorithm=algorithm,
        disease=disease,
        risk_probability=risk_probability,
        risk_class=risk_class,
        threshold=threshold,
        model_version=loaded.entry.get("model_version"),
        feature_schema_version=loaded.contract["feature_schema_version"],
        preprocessing_version=loaded.contract["preprocessing_version"],
        target_schema_id=target.get("schema_id"),
        positive_class_meaning=target.get("positive_meaning"),
        negative_class_meaning=target.get("negative_meaning"),
        prediction_type="model_estimated_risk_classification",
        correlation_id=correlation_id,
    )
