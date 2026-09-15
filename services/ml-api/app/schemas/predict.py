"""Prediction request/response schemas (Phase 4G)."""

from __future__ import annotations

from typing import Any

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator


class PredictRequest(BaseModel):
    """
    Single risk-assessment feature vector.

    Clients must NOT supply threshold, artifact_path, or patient identifiers.
    Feature names must match the registered model contract exactly.
    """

    model_config = ConfigDict(extra="forbid")

    model_id: str = Field(
        min_length=3,
        max_length=64,
        description="Immutable registered model ID (e.g. LR-DIABETES-001).",
        examples=["LR-DIABETES-001"],
    )
    features: dict[str, Any] = Field(
        description="Canonical feature vector from the registered model schema.",
    )

    @field_validator("model_id")
    @classmethod
    def model_id_no_paths(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("model_id must not be empty")
        if ".." in cleaned or "/" in cleaned or "\\" in cleaned:
            raise ValueError("model_id must not contain filesystem path characters")
        return cleaned

    @model_validator(mode="after")
    def reject_threshold_and_paths(self) -> "PredictRequest":
        # Extra=forbid already blocks threshold; keep defensive check on features keys.
        forbidden_feature_keys = {"threshold", "artifact_path", "filepath", "filename"}
        overlap = forbidden_feature_keys.intersection(self.features.keys())
        if overlap:
            raise ValueError(f"Forbidden feature keys: {sorted(overlap)}")
        return self


class PredictResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    model_id: str
    algorithm: str
    disease: str
    risk_probability: float = Field(ge=0.0, le=1.0)
    risk_class: int = Field(description="0 = negative classification; 1 = positive classification")
    threshold: float
    model_version: str | None = None
    feature_schema_version: str
    preprocessing_version: str
    target_schema_id: str | None = None
    positive_class_meaning: str | None = None
    negative_class_meaning: str | None = None
    prediction_type: str = "model_estimated_risk_classification"
    clinical_boundary: str = (
        "Decision-support output only — not a clinical diagnosis, prescription, or treatment order."
    )
    correlation_id: str
    latency_ms: float | None = None


class ReadyResponse(BaseModel):
    status: str
    service: str
    version: str
    registry_accessible: bool
    models_registered: int
    message: str
