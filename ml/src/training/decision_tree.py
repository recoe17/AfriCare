"""Decision Tree training pipeline (Phase 4D).

Uses Phase 4B prepared splits and preprocessing builders (without numeric scaling).
Does NOT evaluate or peek at the held-out test set.
Does NOT compare results to Logistic Regression (Phase 4E).
Does NOT modify Logistic Regression baselines.
"""

from __future__ import annotations

import json
from datetime import datetime, timezone
from typing import Any

import joblib
import numpy as np
import pandas as pd
from sklearn.pipeline import Pipeline
from sklearn.tree import DecisionTreeClassifier
from sklearn.metrics import (
    accuracy_score,
    f1_score,
    precision_score,
    recall_score,
    roc_auc_score,
)

from common.config import load_experiment_defaults, load_yaml
from common.constants import DISCLAIMER_CODE, PRISMA_ALGORITHM, PRISMA_DISEASE
from common.paths import configs_dir, ml_root, models_dir, reports_dir
from preprocessing.pipelines import build_feature_preprocessor, describe_preprocessor_policy
from training.dataset_loader import (
    DatasetContractError,
    assert_test_split_unused,
    load_prepared_disease,
)


def load_decision_tree_config() -> dict[str, Any]:
    return load_yaml(configs_dir() / "algorithms" / "decision_tree.yaml")


def build_decision_tree_pipeline(
    *,
    numeric_features: list[str],
    categorical_features: list[str],
    dt_config: dict[str, Any] | None = None,
) -> Pipeline:
    """Couple Phase 4B preprocessor (unscaled) with DecisionTreeClassifier."""
    cfg = dt_config or load_decision_tree_config()
    preprocessor = build_feature_preprocessor(
        numeric_features=numeric_features,
        categorical_features=categorical_features,
        scale_numeric=bool(cfg.get("scale_numeric", False)),
    )
    classifier = DecisionTreeClassifier(
        class_weight=cfg.get("class_weight", "balanced"),
        criterion=str(cfg.get("criterion", "gini")),
        max_depth=int(cfg.get("max_depth", 5)),
        min_samples_split=int(cfg.get("min_samples_split", 2)),
        min_samples_leaf=int(cfg.get("min_samples_leaf", 1)),
        random_state=int(cfg.get("random_state", 42)),
    )
    return Pipeline(
        steps=[
            ("preprocessor", preprocessor),
            ("classifier", classifier),
        ]
    )


def _binary_metrics(
    y_true: pd.Series | np.ndarray,
    y_prob: np.ndarray,
    *,
    threshold: float,
) -> dict[str, float]:
    y_pred = (y_prob >= threshold).astype(int)
    out: dict[str, float] = {
        "accuracy": float(accuracy_score(y_true, y_pred)),
        "precision": float(precision_score(y_true, y_pred, zero_division=0)),
        "recall": float(recall_score(y_true, y_pred, zero_division=0)),
        "f1": float(f1_score(y_true, y_pred, zero_division=0)),
    }
    if len(np.unique(y_true)) > 1:
        out["roc_auc"] = float(roc_auc_score(y_true, y_prob))
    else:
        out["roc_auc"] = float("nan")
    return out


def _tree_structure(pipeline: Pipeline) -> dict[str, Any]:
    clf: DecisionTreeClassifier = pipeline.named_steps["classifier"]
    tree = clf.tree_
    return {
        "max_depth_param": int(clf.max_depth) if clf.max_depth is not None else None,
        "actual_depth": int(tree.max_depth),
        "n_nodes": int(tree.node_count),
        "n_leaves": int(tree.n_leaves),
        "n_features": int(clf.n_features_in_),
        "criterion": str(clf.criterion),
        "random_state": clf.random_state,
    }


def _assert_disease_target_contract(disease: str, data) -> None:
    if data.disease != disease:
        raise DatasetContractError(
            f"Disease mismatch: requested {disease}, loaded {data.disease}"
        )
    if data.manifest.get("disease") != disease:
        raise DatasetContractError(
            f"Manifest disease mismatch for {disease}: {data.manifest.get('disease')}"
        )
    target_col = data.manifest.get("target_definition", {}).get("source_column")
    if target_col and target_col in data.X_train.columns:
        raise DatasetContractError(
            f"Target leakage: source column {target_col!r} present in features for {disease}"
        )
    classes = sorted(int(c) for c in data.y_train.unique())
    if classes != [0, 1]:
        raise DatasetContractError(
            f"Expected binary target classes {{0,1}} for {disease}, got {classes}"
        )


def _sanity_check_pipeline(pipeline: Pipeline, X: pd.DataFrame, cfg: dict[str, Any]) -> None:
    clf = pipeline.named_steps["classifier"]
    if not isinstance(clf, DecisionTreeClassifier):
        raise DatasetContractError("Classifier is not DecisionTreeClassifier")
    if clf.random_state != int(cfg.get("random_state", 42)):
        raise DatasetContractError("DecisionTree random_state mismatch")
    if clf.max_depth != int(cfg.get("max_depth", 5)):
        raise DatasetContractError("DecisionTree max_depth mismatch")
    if not hasattr(pipeline, "predict_proba"):
        raise DatasetContractError("Pipeline missing predict_proba")
    proba = pipeline.predict_proba(X.iloc[: min(5, len(X))])
    if proba.ndim != 2 or proba.shape[1] < 2:
        raise DatasetContractError("Unexpected predict_proba shape")
    if np.any(proba < 0) or np.any(proba > 1):
        raise DatasetContractError("Probabilities outside [0, 1]")


def train_decision_tree_for_disease(
    disease: str,
    *,
    dt_config: dict[str, Any] | None = None,
) -> dict[str, Any]:
    cfg = dt_config or load_decision_tree_config()
    defaults = load_experiment_defaults()
    data = load_prepared_disease(disease, include_test=False)
    _assert_disease_target_contract(disease, data)

    model_ids = cfg.get("model_ids", {})
    model_id = str(model_ids.get(disease, f"DT-{disease.upper()}-001"))

    pipeline = build_decision_tree_pipeline(
        numeric_features=data.numeric_features,
        categorical_features=data.categorical_features,
        dt_config=cfg,
    )

    # Fit ONLY on training split.
    pipeline.fit(data.X_train, data.y_train)
    _sanity_check_pipeline(pipeline, data.X_train, cfg)

    threshold = float(cfg.get("decision_threshold", 0.5))
    train_prob = pipeline.predict_proba(data.X_train)[:, 1]
    val_prob = pipeline.predict_proba(data.X_val)[:, 1]

    metrics = {
        "train": _binary_metrics(data.y_train, train_prob, threshold=threshold),
        "validation": _binary_metrics(data.y_val, val_prob, threshold=threshold),
    }

    class_dist = {
        "train": {
            str(k): int(v) for k, v in data.y_train.value_counts().sort_index().items()
        },
        "validation": {
            str(k): int(v) for k, v in data.y_val.value_counts().sort_index().items()
        },
    }

    report: dict[str, Any] = {
        "phase": "4D",
        "experiment_id": model_id,
        "model_id": model_id,
        "algorithm": "decision_tree",
        "disease": disease,
        "prisma_disease": PRISMA_DISEASE.get(disease, disease.upper()),
        "prisma_algorithm": PRISMA_ALGORITHM["decision_tree"],
        "model_name": f"africare_dt_{disease}",
        "model_version": "0.1.0-phase4d-baseline",
        "feature_schema_version": defaults.get("feature_schema_version"),
        "dataset_id": data.manifest.get("dataset_id"),
        "dataset_version": data.manifest.get("dataset_version")
        or data.manifest.get("preparation_version")
        or "phase4b-prepared",
        "target_definition": data.manifest.get("target_definition"),
        "disclaimer_code": DISCLAIMER_CODE,
        "clinical_boundary": {
            "output_type": "model_estimated_risk",
            "not_a_diagnosis": True,
            "language": [
                "model-estimated risk",
                "predicted risk probability",
                "risk classification",
            ],
        },
        "random_state": int(cfg.get("random_state", 42)),
        "hyperparameters": {
            "class_weight": cfg.get("class_weight"),
            "criterion": cfg.get("criterion"),
            "max_depth": int(cfg.get("max_depth", 5)),
            "min_samples_split": int(cfg.get("min_samples_split", 2)),
            "min_samples_leaf": int(cfg.get("min_samples_leaf", 1)),
            "decision_threshold": threshold,
            "scale_numeric": bool(cfg.get("scale_numeric", False)),
        },
        "imbalance_strategy": {
            "method": "class_weight",
            "value": cfg.get("class_weight"),
            "rationale": (
                "Aligned with Phase 4B/4C imbalance analysis. "
                "class_weight='balanced' preferred; SMOTE not applied."
            ),
            "class_distribution": class_dist,
            "phase4b_target_profile": data.manifest.get("profile", {}).get("target"),
        },
        "preprocessing": {
            **describe_preprocessor_policy(),
            "decision_tree_note": (
                "Numeric StandardScaler is disabled for Decision Trees "
                "(scale_numeric=False). Imputation and categorical one-hot encoding "
                "still follow the Phase 4B contract."
            ),
        },
        "features": {
            "numeric": data.numeric_features,
            "categorical": data.categorical_features,
            "research": data.research_features,
        },
        "split_usage": {
            "train": "fit preprocessor + DecisionTreeClassifier",
            "validation": "VALIDATION BASELINE monitoring only (no tuning)",
            "test": "UNUSED in Phase 4D — reserved for Phase 4E",
        },
        "n_rows": {
            "train": int(len(data.X_train)),
            "validation": int(len(data.X_val)),
            "test": int(data.manifest.get("split", {}).get("n_test", 0)),
        },
        "metrics": metrics,
        "metrics_label": "VALIDATION BASELINE",
        "metrics_note": (
            "Train/validation metrics are VALIDATION BASELINE monitoring figures only. "
            "They are NOT Capstone final held-out results and must NOT be compared to "
            "Logistic Regression until Phase 4E."
        ),
        "tree_structure": _tree_structure(pipeline),
        "trained_at_utc": datetime.now(timezone.utc).isoformat(),
        "test_set_used": False,
        "compared_to_logistic_regression": False,
    }

    assert_test_split_unused(report)
    paths = _persist_artefacts(disease, pipeline, report, cfg)
    report["artefact_paths"] = paths
    return report


def _persist_artefacts(
    disease: str,
    pipeline: Pipeline,
    report: dict[str, Any],
    cfg: dict[str, Any],
) -> dict[str, str]:
    model_dir = models_dir() / "decision_tree" / disease
    model_dir.mkdir(parents=True, exist_ok=True)
    report_dir = reports_dir() / "decision_tree"
    report_dir.mkdir(parents=True, exist_ok=True)

    model_path = model_dir / "model.joblib"
    meta_path = model_dir / "metadata.json"
    report_path = report_dir / f"{disease}_baseline.json"

    joblib.dump(pipeline, model_path)

    metadata = {
        "phase": "4D",
        "model_id": report["model_id"],
        "experiment_id": report["experiment_id"],
        "algorithm": "decision_tree",
        "disease": disease,
        "model_name": report["model_name"],
        "model_version": report["model_version"],
        "feature_schema_version": report["feature_schema_version"],
        "dataset_id": report["dataset_id"],
        "dataset_version": report.get("dataset_version"),
        "target_definition": report.get("target_definition"),
        "disclaimer_code": report["disclaimer_code"],
        "random_state": report["random_state"],
        "class_weight": report["hyperparameters"].get("class_weight"),
        "criterion": report["hyperparameters"].get("criterion"),
        "max_depth": report["hyperparameters"].get("max_depth"),
        "min_samples_split": report["hyperparameters"].get("min_samples_split"),
        "min_samples_leaf": report["hyperparameters"].get("min_samples_leaf"),
        "classification_threshold": report["hyperparameters"].get("decision_threshold"),
        "preprocessing_version": report.get("preprocessing", {}).get("version"),
        "preprocessing": report.get("preprocessing"),
        "hyperparameters": report["hyperparameters"],
        "features": report["features"],
        "tree_structure": report["tree_structure"],
        "training_row_count": report["n_rows"]["train"],
        "validation_row_count": report["n_rows"]["validation"],
        "test_row_count": report["n_rows"]["test"],
        "n_rows": report["n_rows"],
        "test_set_used": False,
        "compared_to_logistic_regression": False,
        "artifact_path": str(model_path.relative_to(ml_root())),
        "model_path": str(model_path.relative_to(ml_root())),
        "report_path": str(report_path.relative_to(ml_root())),
        "trained_at_utc": report["trained_at_utc"],
        "note": (
            "joblib artefact is a fitted sklearn Pipeline(preprocessor + DecisionTreeClassifier). "
            "Research baseline — not a clinical diagnosis engine. "
            "Numeric features are NOT scaled for trees."
        ),
    }
    meta_path.write_text(json.dumps(metadata, indent=2, sort_keys=True) + "\n", encoding="utf-8")
    report_path.write_text(json.dumps(report, indent=2, sort_keys=True) + "\n", encoding="utf-8")

    return {
        "model": str(model_path.relative_to(ml_root())),
        "metadata": str(meta_path.relative_to(ml_root())),
        "report": str(report_path.relative_to(ml_root())),
    }


def train_all_decision_trees() -> dict[str, Any]:
    cfg = load_decision_tree_config()
    diseases = list(cfg.get("diseases", ["diabetes", "hypertension", "cardiovascular_disease"]))
    results = {}
    for disease in diseases:
        results[disease] = train_decision_tree_for_disease(disease, dt_config=cfg)

    summary = {
        "phase": "4D",
        "algorithm": "decision_tree",
        "diseases_trained": diseases,
        "model_ids": {d: results[d]["model_id"] for d in diseases},
        "test_set_used": False,
        "logistic_regression_modified": False,
        "compared_to_logistic_regression": False,
        "inference_endpoints": "NONE",
        "risk_records_created": "NONE",
        "trained_at_utc": datetime.now(timezone.utc).isoformat(),
        "reports": {d: results[d]["artefact_paths"]["report"] for d in diseases},
    }
    summary_path = reports_dir() / "decision_tree" / "phase4d_summary.json"
    summary_path.parent.mkdir(parents=True, exist_ok=True)
    summary_path.write_text(json.dumps(summary, indent=2, sort_keys=True) + "\n", encoding="utf-8")
    summary["summary_path"] = str(summary_path.relative_to(ml_root()))
    return {"summary": summary, "results": results}
