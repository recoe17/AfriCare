"""Load Phase 4C/4D model artefacts without retraining or overwriting."""

from __future__ import annotations

import json
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import joblib
from sklearn.pipeline import Pipeline

from common.config import load_yaml
from common.paths import configs_dir, ml_root, models_dir


class ArtifactContractError(ValueError):
    """Raised when a persisted model artefact fails Phase 4E contract checks."""


@dataclass
class LoadedModelArtifact:
    disease: str
    algorithm: str
    experiment_id: str
    model_path: Path
    metadata_path: Path
    metadata: dict[str, Any]
    pipeline: Pipeline


def load_phase4e_config() -> dict[str, Any]:
    return load_yaml(configs_dir() / "evaluation" / "phase4e.yaml")


def _expected_experiment_id(cfg: dict[str, Any], algorithm: str, disease: str) -> str:
    return str(cfg["experiment_ids"][algorithm][disease])


def artifact_paths(algorithm: str, disease: str) -> tuple[Path, Path]:
    root = models_dir() / algorithm / disease
    return root / "model.joblib", root / "metadata.json"


def load_model_artifact(
    algorithm: str,
    disease: str,
    *,
    cfg: dict[str, Any] | None = None,
) -> LoadedModelArtifact:
    """Load a fitted pipeline + metadata. Never calls fit()."""
    cfg = cfg or load_phase4e_config()
    model_path, meta_path = artifact_paths(algorithm, disease)
    if not model_path.exists():
        raise ArtifactContractError(f"Missing model artefact: {model_path}")
    if not meta_path.exists():
        raise ArtifactContractError(f"Missing metadata: {meta_path}")

    metadata = json.loads(meta_path.read_text(encoding="utf-8"))
    expected_id = _expected_experiment_id(cfg, algorithm, disease)

    if metadata.get("disease") != disease:
        raise ArtifactContractError(
            f"Disease mismatch in {meta_path}: expected {disease}, got {metadata.get('disease')}"
        )
    if metadata.get("algorithm") != algorithm:
        raise ArtifactContractError(
            f"Algorithm mismatch in {meta_path}: expected {algorithm}, got {metadata.get('algorithm')}"
        )

    # DT stores model_id; LR historically may omit it — map via config.
    stored_id = metadata.get("model_id") or metadata.get("experiment_id")
    if stored_id and stored_id != expected_id:
        raise ArtifactContractError(
            f"Experiment ID mismatch for {algorithm}/{disease}: "
            f"expected {expected_id}, got {stored_id}"
        )

    if metadata.get("feature_schema_version") not in (None, "0.1.0-research"):
        raise ArtifactContractError(
            f"Unexpected feature_schema_version in {meta_path}: "
            f"{metadata.get('feature_schema_version')}"
        )

    threshold = (
        metadata.get("classification_threshold")
        or metadata.get("hyperparameters", {}).get("decision_threshold")
    )
    if threshold is not None and float(threshold) != float(cfg.get("threshold", 0.5)):
        raise ArtifactContractError(
            f"Threshold mismatch for {algorithm}/{disease}: "
            f"metadata={threshold}, evaluation={cfg.get('threshold')}"
        )

    pipeline = joblib.load(model_path)
    if not isinstance(pipeline, Pipeline):
        raise ArtifactContractError(f"Expected sklearn Pipeline in {model_path}")
    if not hasattr(pipeline, "predict_proba"):
        raise ArtifactContractError(f"Pipeline missing predict_proba: {model_path}")

    return LoadedModelArtifact(
        disease=disease,
        algorithm=algorithm,
        experiment_id=expected_id,
        model_path=model_path,
        metadata_path=meta_path,
        metadata=metadata,
        pipeline=pipeline,
    )


def assert_artifact_untouched(model_path: Path, mtime_before: float) -> None:
    if model_path.stat().st_mtime != mtime_before:
        raise ArtifactContractError(
            f"Model artefact was modified during evaluation: {model_path}"
        )


def relative_artifact_path(path: Path) -> str:
    return str(path.resolve().relative_to(ml_root()))
