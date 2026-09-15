"""Build central model registry from existing Phase 4C/4D artefacts (no retraining)."""

from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from common.config import load_yaml
from common.constants import ALGORITHMS, DISEASE_KEYS, FEATURE_SCHEMA_VERSION
from common.paths import configs_dir, ml_root, models_dir
from preprocessing.pipelines import describe_preprocessor_policy
from registry.integrity import sha256_file
from training.dataset_loader import load_manifest


def load_phase4f_config() -> dict[str, Any]:
    return load_yaml(configs_dir() / "registry" / "phase4f.yaml")


def _artifact_paths(algorithm: str, disease: str) -> tuple[Path, Path]:
    root = models_dir() / algorithm / disease
    return root / "model.joblib", root / "metadata.json"


def _load_json(path: Path) -> dict[str, Any]:
    return json.loads(path.read_text(encoding="utf-8"))


def _training_report_path(algorithm: str, disease: str) -> str:
    sub = "logistic_regression" if algorithm == "logistic_regression" else "decision_tree"
    return f"reports/{sub}/{disease}_baseline.json"


def _evaluation_report_path(disease: str, algorithm: str) -> str:
    return f"reports/evaluation/{disease}_{algorithm}_test.json"


def _row_counts(
    metadata: dict[str, Any],
    manifest: dict[str, Any],
) -> dict[str, int]:
    split = manifest.get("split", {})
    n_rows = metadata.get("n_rows") or {}
    return {
        "train": int(
            metadata.get("training_row_count")
            or n_rows.get("train")
            or split.get("n_train", 0)
        ),
        "validation": int(
            metadata.get("validation_row_count")
            or n_rows.get("validation")
            or split.get("n_val", 0)
        ),
        "test": int(
            metadata.get("test_row_count")
            or n_rows.get("test")
            or split.get("n_test", 0)
        ),
    }


def _hyperparameters(metadata: dict[str, Any], algorithm: str) -> dict[str, Any]:
    hp = dict(metadata.get("hyperparameters") or {})
    if algorithm == "decision_tree":
        for key in ("criterion", "max_depth", "min_samples_split", "min_samples_leaf", "class_weight"):
            if key in metadata and key not in hp:
                hp[key] = metadata[key]
    return hp


def _tree_structure(metadata: dict[str, Any]) -> dict[str, Any] | None:
    ts = metadata.get("tree_structure")
    if not ts:
        return None
    return {
        "criterion": ts.get("criterion") or metadata.get("criterion"),
        "max_depth_param": ts.get("max_depth_param") or metadata.get("max_depth"),
        "actual_depth": ts.get("actual_depth"),
        "node_count": ts.get("n_nodes"),
        "leaf_count": ts.get("n_leaves"),
        "n_features": ts.get("n_features"),
    }


def build_registry_entry(spec: dict[str, Any], cfg: dict[str, Any]) -> dict[str, Any]:
    model_id = str(spec["model_id"])
    algorithm = str(spec["algorithm"])
    disease = str(spec["disease"])
    manifest = load_manifest(disease)
    model_path, meta_path = _artifact_paths(algorithm, disease)
    if not model_path.exists():
        raise FileNotFoundError(f"Missing artefact: {model_path}")
    if not meta_path.exists():
        raise FileNotFoundError(f"Missing metadata: {meta_path}")

    metadata = _load_json(meta_path)
    rows = _row_counts(metadata, manifest)
    preprocessing = metadata.get("preprocessing") or describe_preprocessor_policy()
    preprocessing_version = (
        metadata.get("preprocessing_version")
        or preprocessing.get("version")
        or "phase4b-0.1.0"
    )
    target_definition = metadata.get("target_definition") or manifest.get("target_definition")
    features = metadata.get("features") or manifest.get("features", {})
    threshold = float(
        metadata.get("classification_threshold")
        or metadata.get("hyperparameters", {}).get("decision_threshold", 0.5)
    )

    if metadata.get("disease") and metadata["disease"] != disease:
        raise ValueError(f"Disease mismatch in metadata for {model_id}")
    if metadata.get("algorithm") and metadata["algorithm"] != algorithm:
        raise ValueError(f"Algorithm mismatch in metadata for {model_id}")

    status = cfg["model_status"][model_id]
    eval_report = _evaluation_report_path(disease, algorithm)

    entry: dict[str, Any] = {
        "model_id": model_id,
        "model_version": metadata.get("model_version"),
        "algorithm": algorithm,
        "disease": disease,
        "status": status,
        "artifact_kind": "research",
        "production_ready": False,
        "clinically_validated": False,
        "artifact_path": str(model_path.relative_to(ml_root())),
        "metadata_path": str(meta_path.relative_to(ml_root())),
        "artifact_sha256": sha256_file(model_path),
        "dataset_id": metadata.get("dataset_id") or manifest.get("dataset_id"),
        "dataset_version": metadata.get("dataset_version") or "phase4b-prepared",
        "target_definition": target_definition,
        "feature_schema_version": metadata.get("feature_schema_version") or FEATURE_SCHEMA_VERSION,
        "preprocessing_version": preprocessing_version,
        "experiment_id": model_id,
        "training_phase": spec.get("training_phase"),
        "training_report": _training_report_path(algorithm, disease),
        "evaluation_phase": "4E",
        "evaluation_report": eval_report,
        "classification_threshold": threshold,
        "positive_class": int((target_definition or {}).get("positive_class", 1)),
        "output_type": "model_estimated_risk",
        "input_features": {
            "numeric": list(features.get("numeric", [])),
            "categorical": list(features.get("categorical", [])),
            "research": list(features.get("research", [])),
        },
        "random_seed": int(metadata.get("random_state", 42)),
        "class_weight": metadata.get("class_weight")
        or metadata.get("hyperparameters", {}).get("class_weight", "balanced"),
        "hyperparameters": _hyperparameters(metadata, algorithm),
        "training_rows": rows["train"],
        "validation_rows": rows["validation"],
        "test_rows": rows["test"],
        "created_at": metadata.get("trained_at_utc"),
        "disclaimer_code": metadata.get("disclaimer_code", "DECISION_SUPPORT_NOT_DIAGNOSIS"),
        "contract": {
            "model_id": model_id,
            "algorithm": algorithm,
            "disease": disease,
            "target_definition": target_definition,
            "feature_schema_version": metadata.get("feature_schema_version") or FEATURE_SCHEMA_VERSION,
            "preprocessing_version": preprocessing_version,
            "input_features": list(features.get("research", [])),
            "output_type": "model_estimated_risk",
            "classification_threshold": threshold,
            "positive_class": int((target_definition or {}).get("positive_class", 1)),
            "status": status,
        },
    }

    tree = _tree_structure(metadata)
    if tree:
        entry["tree_structure"] = tree

    return entry


def build_model_registry(*, write: bool = True) -> dict[str, Any]:
    cfg = load_phase4f_config()
    entries = [build_registry_entry(spec, cfg) for spec in cfg["models"]]

    registry = {
        "registry_version": "1.0.0",
        "phase": "4F",
        "generated_at_utc": datetime.now(timezone.utc).isoformat(),
        "semantic_versioning_policy": cfg.get("semantic_versioning"),
        "valid_statuses": cfg.get("valid_statuses"),
        "research_boundary": cfg.get("research_boundary"),
        "candidate_policy": cfg.get("candidate_policy"),
        "models": entries,
    }

    if write:
        out_path = ml_root() / cfg["registry_path"]
        out_path.parent.mkdir(parents=True, exist_ok=True)
        out_path.write_text(json.dumps(registry, indent=2, sort_keys=True) + "\n", encoding="utf-8")

    return registry
