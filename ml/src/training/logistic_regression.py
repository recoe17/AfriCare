"""Logistic Regression training pipeline (Phase 4C).

Uses Phase 4B prepared splits and preprocessing builders.
Does NOT evaluate or peek at the held-out test set.
Does NOT train Decision Trees (Phase 4D).
"""

from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    f1_score,
    precision_score,
    recall_score,
    roc_auc_score,
)
from sklearn.pipeline import Pipeline

from common.config import load_experiment_defaults, load_yaml
from common.constants import DISCLAIMER_CODE, PRISMA_ALGORITHM, PRISMA_DISEASE
from common.paths import configs_dir, ml_root, models_dir, reports_dir
from preprocessing.pipelines import build_feature_preprocessor, describe_preprocessor_policy
from training.dataset_loader import (
    DatasetContractError,
    assert_test_split_unused,
    load_prepared_disease,
)


def load_logistic_regression_config() -> dict[str, Any]:
    return load_yaml(configs_dir() / "algorithms" / "logistic_regression.yaml")


def build_logistic_regression_pipeline(
    *,
    numeric_features: list[str],
    categorical_features: list[str],
    lr_config: dict[str, Any] | None = None,
) -> Pipeline:
    """Couple Phase 4B preprocessor (scaled) with LogisticRegression."""
    cfg = lr_config or load_logistic_regression_config()
    preprocessor = build_feature_preprocessor(
        numeric_features=numeric_features,
        categorical_features=categorical_features,
        scale_numeric=True,
    )
    classifier = LogisticRegression(
        class_weight=cfg.get("class_weight", "balanced"),
        max_iter=int(cfg.get("max_iter", 2000)),
        solver=str(cfg.get("solver", "lbfgs")),
        penalty=str(cfg.get("penalty", "l2")),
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
    # ROC-AUC requires both classes present
    if len(np.unique(y_true)) > 1:
        out["roc_auc"] = float(roc_auc_score(y_true, y_prob))
    else:
        out["roc_auc"] = float("nan")
    return out


def _coefficient_table(pipeline: Pipeline, feature_names_in: list[str]) -> list[dict[str, Any]]:
    """Map coefficients back to preprocessed feature names when available."""
    classifier: LogisticRegression = pipeline.named_steps["classifier"]
    preprocessor = pipeline.named_steps["preprocessor"]
    try:
        names = list(preprocessor.get_feature_names_out())
    except Exception:
        names = [f"feature_{i}" for i in range(len(classifier.coef_.ravel()))]
    coefs = classifier.coef_.ravel()
    rows = []
    for name, coef in zip(names, coefs, strict=False):
        rows.append({"feature": str(name), "coefficient": float(coef)})
    rows.sort(key=lambda r: abs(r["coefficient"]), reverse=True)
    return rows


def train_logistic_regression_for_disease(
    disease: str,
    *,
    lr_config: dict[str, Any] | None = None,
) -> dict[str, Any]:
    cfg = lr_config or load_logistic_regression_config()
    defaults = load_experiment_defaults()
    data = load_prepared_disease(disease, include_test=False)

    pipeline = build_logistic_regression_pipeline(
        numeric_features=data.numeric_features,
        categorical_features=data.categorical_features,
        lr_config=cfg,
    )

    # Fit ONLY on training split — imputation/scaling/categories learned here.
    pipeline.fit(data.X_train, data.y_train)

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
        "phase": "4C",
        "algorithm": "logistic_regression",
        "disease": disease,
        "prisma_disease": PRISMA_DISEASE.get(disease, disease.upper()),
        "prisma_algorithm": PRISMA_ALGORITHM["logistic_regression"],
        "model_name": f"africare_lr_{disease}",
        "model_version": "0.1.0-phase4c-baseline",
        "feature_schema_version": defaults.get("feature_schema_version"),
        "dataset_id": data.manifest.get("dataset_id"),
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
            "max_iter": int(cfg.get("max_iter", 2000)),
            "solver": cfg.get("solver"),
            "penalty": cfg.get("penalty"),
            "decision_threshold": threshold,
        },
        "imbalance_strategy": {
            "method": "class_weight",
            "value": cfg.get("class_weight"),
            "rationale": (
                "Phase 4B documented imbalance (especially diabetes). "
                "class_weight='balanced' is the preferred initial strategy; "
                "SMOTE was not applied."
            ),
            "class_distribution": class_dist,
            "phase4b_target_profile": data.manifest.get("profile", {}).get("target"),
        },
        "preprocessing": describe_preprocessor_policy(),
        "features": {
            "numeric": data.numeric_features,
            "categorical": data.categorical_features,
            "research": data.research_features,
        },
        "split_usage": {
            "train": "fit preprocessor + classifier",
            "validation": "baseline monitoring metrics only (no hyperparameter search)",
            "test": "UNUSED in Phase 4C — reserved for Phase 4E",
        },
        "n_rows": {
            "train": int(len(data.X_train)),
            "validation": int(len(data.X_val)),
        },
        "metrics": metrics,
        "metrics_note": (
            "Train/validation metrics are baseline monitoring figures only. "
            "They are NOT Capstone final held-out results. Phase 4E evaluates the test set."
        ),
        "coefficients": _coefficient_table(pipeline, data.research_features),
        "intercept": float(pipeline.named_steps["classifier"].intercept_.ravel()[0]),
        "n_iter": _n_iter(pipeline),
        "trained_at_utc": datetime.now(timezone.utc).isoformat(),
        "test_set_used": False,
    }

    assert_test_split_unused(report)
    paths = _persist_artefacts(disease, pipeline, report, cfg)
    report["artefact_paths"] = paths
    return report


def _n_iter(pipeline: Pipeline) -> int | list[int] | None:
    clf: LogisticRegression = pipeline.named_steps["classifier"]
    n_iter = getattr(clf, "n_iter_", None)
    if n_iter is None:
        return None
    if hasattr(n_iter, "tolist"):
        return n_iter.tolist()
    return int(n_iter)


def _persist_artefacts(
    disease: str,
    pipeline: Pipeline,
    report: dict[str, Any],
    cfg: dict[str, Any],
) -> dict[str, str]:
    model_dir = models_dir() / "logistic_regression" / disease
    model_dir.mkdir(parents=True, exist_ok=True)
    report_dir = reports_dir() / "logistic_regression"
    report_dir.mkdir(parents=True, exist_ok=True)

    model_path = model_dir / "model.joblib"
    meta_path = model_dir / "metadata.json"
    report_path = report_dir / f"{disease}_baseline.json"

    joblib.dump(pipeline, model_path)

    metadata = {
        "phase": "4C",
        "algorithm": "logistic_regression",
        "disease": disease,
        "model_name": report["model_name"],
        "model_version": report["model_version"],
        "feature_schema_version": report["feature_schema_version"],
        "dataset_id": report["dataset_id"],
        "disclaimer_code": report["disclaimer_code"],
        "hyperparameters": report["hyperparameters"],
        "features": report["features"],
        "test_set_used": False,
        "model_path": str(model_path.relative_to(ml_root())),
        "report_path": str(report_path.relative_to(ml_root())),
        "trained_at_utc": report["trained_at_utc"],
        "note": (
            "joblib artefact is a fitted sklearn Pipeline(preprocessor + LogisticRegression). "
            "It is a research baseline model — not a clinical diagnosis engine."
        ),
    }
    meta_path.write_text(json.dumps(metadata, indent=2, sort_keys=True) + "\n", encoding="utf-8")
    report_path.write_text(json.dumps(report, indent=2, sort_keys=True) + "\n", encoding="utf-8")

    return {
        "model": str(model_path.relative_to(ml_root())),
        "metadata": str(meta_path.relative_to(ml_root())),
        "report": str(report_path.relative_to(ml_root())),
    }


def train_all_logistic_regression() -> dict[str, Any]:
    cfg = load_logistic_regression_config()
    diseases = list(cfg.get("diseases", ["diabetes", "hypertension", "cardiovascular_disease"]))
    results = {}
    for disease in diseases:
        results[disease] = train_logistic_regression_for_disease(disease, lr_config=cfg)

    summary = {
        "phase": "4C",
        "algorithm": "logistic_regression",
        "diseases_trained": diseases,
        "test_set_used": False,
        "decision_tree_trained": False,
        "inference_endpoints": "NONE",
        "risk_records_created": "NONE",
        "trained_at_utc": datetime.now(timezone.utc).isoformat(),
        "reports": {
            d: results[d]["artefact_paths"]["report"] for d in diseases
        },
    }
    summary_path = reports_dir() / "logistic_regression" / "phase4c_summary.json"
    summary_path.parent.mkdir(parents=True, exist_ok=True)
    summary_path.write_text(json.dumps(summary, indent=2, sort_keys=True) + "\n", encoding="utf-8")
    summary["summary_path"] = str(summary_path.relative_to(ml_root()))
    return {"summary": summary, "results": results}
