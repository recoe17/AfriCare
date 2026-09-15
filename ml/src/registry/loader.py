"""Safe model loading by registry ID with optional in-process cache."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any

import joblib
import pandas as pd
from sklearn.pipeline import Pipeline

from common.paths import ml_root
from registry.exceptions import RegistryContractError, RegistrySecurityError
from registry.registry import ModelRegistry, get_registry
from registry.security import validate_model_id


@dataclass
class LoadedModel:
    model_id: str
    pipeline: Pipeline
    contract: dict[str, Any]
    entry: dict[str, Any]


class ModelLoader:
    """
    Load registered models by immutable ID.

    Never accepts arbitrary filesystem paths from callers.
    """

    def __init__(self, registry: ModelRegistry | None = None) -> None:
        self._registry = registry or get_registry()
        self._cache: dict[str, LoadedModel] = {}

    def get_model(self, model_id: str, *, use_cache: bool = True) -> LoadedModel:
        model_id = validate_model_id(model_id)
        if use_cache and model_id in self._cache:
            return self._cache[model_id]

        self._registry.verify(model_id)
        entry = self._registry.get_entry(model_id)
        artifact_path = ml_root() / entry["artifact_path"]
        pipeline = joblib.load(artifact_path)
        if not isinstance(pipeline, Pipeline):
            raise RegistryContractError(f"Expected sklearn Pipeline for {model_id}")
        if not hasattr(pipeline, "predict_proba"):
            raise RegistryContractError(f"Pipeline missing predict_proba for {model_id}")

        loaded = LoadedModel(
            model_id=model_id,
            pipeline=pipeline,
            contract=self._registry.get_contract(model_id),
            entry=entry,
        )
        if use_cache:
            self._cache[model_id] = loaded
        return loaded

    def get_entry(self, model_id: str) -> dict[str, Any]:
        return self._registry.get_entry(validate_model_id(model_id))

    def get_metadata(self, model_id: str) -> dict[str, Any]:
        return self._registry.get_metadata(validate_model_id(model_id))

    def verify(self, model_id: str) -> bool:
        return self._registry.verify(validate_model_id(model_id))

    def list_models(self, *, status: str | None = None) -> list[dict[str, Any]]:
        return self._registry.list_models(status=status)

    def clear_cache(self) -> None:
        self._cache.clear()

    @staticmethod
    def load_from_path(path: str) -> Pipeline:
        """Reject arbitrary path loading — registry IDs only."""
        raise RegistrySecurityError(
            "Arbitrary filesystem model loading is forbidden. Use get_model(model_id)."
        )


def make_validation_fixture(entry: dict[str, Any]) -> pd.DataFrame:
    """Deterministic single-row fixture from registered input feature schema."""
    features = entry["input_features"]["research"]
    numeric = set(entry["input_features"].get("numeric", []))
    row: dict[str, float | int | str] = {}
    for name in features:
        if name in numeric:
            row[name] = 0.0
        else:
            row[name] = 0
    return pd.DataFrame([row], columns=features)


def round_trip_predict(loaded: LoadedModel) -> dict[str, Any]:
    """Controlled validation prediction — not patient data."""
    X = make_validation_fixture(loaded.entry)
    proba = loaded.pipeline.predict_proba(X)
    pred = loaded.pipeline.predict(X)
    pos_class = int(loaded.contract["positive_class"])
    classes = list(loaded.pipeline.named_steps["classifier"].classes_)
    if pos_class not in classes:
        raise RegistryContractError(
            f"Positive class {pos_class} not in classifier classes {classes}"
        )
    pos_idx = classes.index(pos_class)
    positive_prob = float(proba[0, pos_idx])
    if not (0.0 <= positive_prob <= 1.0):
        raise RegistryContractError(f"Probability out of range: {positive_prob}")
    return {
        "predicted_class": int(pred[0]),
        "positive_class_probability": positive_prob,
        "threshold": float(loaded.contract["classification_threshold"]),
        "output_type": loaded.contract["output_type"],
    }
