"""Phase 4E held-out evaluation orchestrator — load artefacts, never retrain."""

from __future__ import annotations

import json
from datetime import datetime, timezone
from typing import Any

import numpy as np
import pandas as pd

from common.constants import DISCLAIMER_CODE, FEATURE_SCHEMA_VERSION, PRISMA_ALGORITHM, PRISMA_DISEASE
from common.paths import ml_root, reports_dir
from evaluation.artifact_loader import (
    ArtifactContractError,
    load_model_artifact,
    load_phase4e_config,
    relative_artifact_path,
)
from evaluation.calibration import calibration_payload
from evaluation.compare import compare_disease_reports
from evaluation.complexity import describe_model_complexity
from evaluation.curves import pr_curve_payload, roc_curve_payload
from evaluation.interpretability import interpretability_payload
from evaluation.metrics import (
    assert_metric_bounds,
    compute_classification_metrics,
)
from evaluation.uncertainty import assert_ci_ordering, bootstrap_metric_cis
from training.dataset_loader import DatasetContractError, load_prepared_disease


def _json_dump(path, payload: dict[str, Any]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(payload, indent=2, sort_keys=True) + "\n", encoding="utf-8")


def _positive_class_index(pipeline) -> int:
    classes = list(pipeline.named_steps["classifier"].classes_)
    if 1 not in classes:
        raise ArtifactContractError(f"Positive class 1 not in classifier.classes_: {classes}")
    return classes.index(1)


def _predict_positive_proba(pipeline, X: pd.DataFrame) -> np.ndarray:
    """Return P(y=1) without fitting."""
    pos_idx = _positive_class_index(pipeline)
    proba = pipeline.predict_proba(X)
    return np.asarray(proba[:, pos_idx], dtype=float)


def evaluate_model_on_test(
    algorithm: str,
    disease: str,
    *,
    X_test: pd.DataFrame,
    y_test: pd.Series,
    manifest: dict[str, Any],
    cfg: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """Evaluate one existing artefact on a provided held-out test frame."""
    cfg = cfg or load_phase4e_config()
    threshold = float(cfg.get("threshold", 0.5))
    artifact = load_model_artifact(algorithm, disease, cfg=cfg)
    mtime_before = artifact.model_path.stat().st_mtime

    # Contract: same features as Phase 4B research schema.
    expected_features = list(manifest["features"]["research"])
    if list(X_test.columns) != expected_features:
        raise DatasetContractError(
            f"Test feature schema mismatch for {disease}: "
            f"columns do not match Phase 4B research features"
        )
    meta_features = artifact.metadata.get("features", {}).get("research")
    if meta_features is not None and list(meta_features) != expected_features:
        raise ArtifactContractError(
            f"Artifact feature schema mismatch for {algorithm}/{disease}"
        )

    y_true = np.asarray(y_test, dtype=int)
    y_prob = _predict_positive_proba(artifact.pipeline, X_test)

    scored = compute_classification_metrics(y_true, y_prob, threshold=threshold)
    assert_metric_bounds(scored["metrics"])
    cm = scored["confusion_matrix"]
    test_rows = int(len(y_true))
    if cm["tn"] + cm["fp"] + cm["fn"] + cm["tp"] != test_rows:
        raise ValueError("Confusion matrix counts do not sum to test_rows")

    positive_count = int(np.sum(y_true == 1))
    prevalence = float(positive_count / test_rows) if test_rows else float("nan")

    boot_cfg = cfg.get("bootstrap", {})
    n_by = boot_cfg.get("n_resamples_by_disease", {})
    n_resamples = int(n_by.get(disease, boot_cfg.get("n_resamples", 500)))
    uncertainty = bootstrap_metric_cis(
        y_true,
        y_prob,
        threshold=threshold,
        n_resamples=n_resamples,
        confidence_level=float(boot_cfg.get("confidence_level", 0.95)),
        random_state=int(cfg.get("random_state", 42)),
    )
    assert_ci_ordering(uncertainty["intervals"])

    cal_cfg = cfg.get("calibration", {})
    calibration = calibration_payload(
        y_true,
        y_prob,
        n_bins=int(cal_cfg.get("n_bins", 10)),
        strategy="uniform",
    )

    report: dict[str, Any] = {
        "evaluation_phase": "4E",
        "metrics_label": "HELD-OUT TEST EVALUATION",
        "experiment_id": artifact.experiment_id,
        "algorithm": algorithm,
        "disease": disease,
        "prisma_disease": PRISMA_DISEASE.get(disease, disease.upper()),
        "prisma_algorithm": PRISMA_ALGORITHM.get(algorithm, algorithm.upper()),
        "dataset_id": manifest.get("dataset_id"),
        "dataset_version": "phase4b-prepared",
        "feature_schema_version": FEATURE_SCHEMA_VERSION,
        "target_definition": manifest.get("target_definition"),
        "split": "held_out_test",
        "test_rows": test_rows,
        "positive_count": positive_count,
        "negative_count": int(np.sum(y_true == 0)),
        "positive_class_prevalence": prevalence,
        "threshold": threshold,
        "threshold_optimized": False,
        "models_retrained": False,
        "preprocessing_fitted_on_test": False,
        "metrics": scored["metrics"],
        "confusion_matrix": cm,
        "roc_curve": roc_curve_payload(y_true, y_prob),
        "pr_curve": pr_curve_payload(y_true, y_prob),
        "calibration": calibration,
        "uncertainty": uncertainty,
        "model_complexity": describe_model_complexity(artifact.pipeline, algorithm),
        "interpretability": interpretability_payload(artifact.pipeline, algorithm),
        "artifact": {
            "model_path": relative_artifact_path(artifact.model_path),
            "metadata_path": relative_artifact_path(artifact.metadata_path),
            "model_version": artifact.metadata.get("model_version"),
            "metadata_dataset_id": artifact.metadata.get("dataset_id"),
            "metadata_phase": artifact.metadata.get("phase"),
        },
        "disclaimer_code": DISCLAIMER_CODE,
        "clinical_boundary": cfg.get("clinical_boundary"),
        "population_limitation": cfg.get("population_limitations", {}).get(disease),
        "zimbabwe_limitation": cfg.get("population_limitations", {}).get("zimbabwe"),
        "cvd_small_sample_warning": disease == "cardiovascular_disease",
        "evaluated_at_utc": datetime.now(timezone.utc).isoformat(),
        "reproducibility": {
            "evaluation_config": "configs/evaluation/phase4e.yaml",
            "random_state": int(cfg.get("random_state", 42)),
            "bootstrap_n_resamples": n_resamples,
            "threshold": threshold,
        },
        "deferred": list(cfg.get("deferred", [])),
    }

    if disease == "cardiovascular_disease":
        report["cvd_limitations"] = {
            "small_sample_size": True,
            "test_rows": test_rows,
            "metric_instability_risk": "HIGH",
            "limited_generalizability": True,
            "no_zimbabwean_external_validation": True,
            "note": (
                "Cleveland CVD cohort is small; wide confidence intervals and unstable "
                "point estimates are expected. Do not overstate precision."
            ),
        }

    # Ensure artefacts were not overwritten.
    if artifact.model_path.stat().st_mtime != mtime_before:
        raise ArtifactContractError(
            f"Model artefact modified during evaluation: {artifact.model_path}"
        )

    out_dir = reports_dir() / "evaluation"
    out_path = out_dir / f"{disease}_{algorithm}_test.json"
    _json_dump(out_path, report)
    report["report_path"] = str(out_path.relative_to(ml_root()))
    return report


def evaluate_disease(disease: str, *, cfg: dict[str, Any] | None = None) -> dict[str, Any]:
    cfg = cfg or load_phase4e_config()
    data = load_prepared_disease(disease, include_test=True)
    if data.X_test is None or data.y_test is None:
        raise DatasetContractError(f"Test split failed to load for {disease}")

    expected_n = int(data.manifest.get("split", {}).get("n_test", len(data.X_test)))
    if len(data.X_test) != expected_n:
        raise DatasetContractError(
            f"Test row count mismatch for {disease}: "
            f"loaded={len(data.X_test)} manifest={expected_n}"
        )

    # Evaluate both algorithms on the identical held-out frames.
    X_test = data.X_test
    y_test = data.y_test
    lr = evaluate_model_on_test(
        "logistic_regression",
        disease,
        X_test=X_test,
        y_test=y_test,
        manifest=data.manifest,
        cfg=cfg,
    )
    dt = evaluate_model_on_test(
        "decision_tree",
        disease,
        X_test=X_test,
        y_test=y_test,
        manifest=data.manifest,
        cfg=cfg,
    )

    if lr["test_rows"] != dt["test_rows"]:
        raise ValueError("LR and DT test_rows diverge — fair comparison broken")
    if lr["threshold"] != dt["threshold"]:
        raise ValueError("LR and DT thresholds diverge — fair comparison broken")

    comparison = compare_disease_reports(
        disease,
        lr,
        dt,
        population_note=str(cfg.get("population_limitations", {}).get(disease, "")),
        zimbabwe_note=str(cfg.get("population_limitations", {}).get("zimbabwe", "")),
    )
    # Attach compact metric tables without giant curve arrays.
    comparison["models"] = {
        "logistic_regression": {
            "experiment_id": lr["experiment_id"],
            "metrics": lr["metrics"],
            "confusion_matrix": lr["confusion_matrix"],
            "uncertainty": lr["uncertainty"],
            "model_complexity": lr["model_complexity"],
            "report_path": lr["report_path"],
        },
        "decision_tree": {
            "experiment_id": dt["experiment_id"],
            "metrics": dt["metrics"],
            "confusion_matrix": dt["confusion_matrix"],
            "uncertainty": dt["uncertainty"],
            "model_complexity": dt["model_complexity"],
            "report_path": dt["report_path"],
        },
    }

    out_path = reports_dir() / "evaluation" / f"{disease}_comparison.json"
    _json_dump(out_path, comparison)
    comparison["report_path"] = str(out_path.relative_to(ml_root()))
    return {
        "disease": disease,
        "logistic_regression": lr,
        "decision_tree": dt,
        "comparison": comparison,
    }


def evaluate_all() -> dict[str, Any]:
    cfg = load_phase4e_config()
    diseases = list(cfg.get("diseases", []))
    results = {d: evaluate_disease(d, cfg=cfg) for d in diseases}

    summary = {
        "phase": "4E",
        "evaluation_label": "HELD-OUT TEST EVALUATION",
        "threshold": float(cfg.get("threshold", 0.5)),
        "threshold_optimization": "DEFERRED FUTURE EXPERIMENT",
        "models_retrained": False,
        "fastapi_inference": "NO",
        "nextjs_integration": "NO",
        "risk_records_created": "NONE",
        "schema_changed": False,
        "diseases_evaluated": diseases,
        "candidate_recommendations": {
            d: results[d]["comparison"]["candidate_recommendation"] for d in diseases
        },
        "comparison_reports": {
            d: results[d]["comparison"]["report_path"] for d in diseases
        },
        "model_reports": {
            d: {
                "logistic_regression": results[d]["logistic_regression"]["report_path"],
                "decision_tree": results[d]["decision_tree"]["report_path"],
            }
            for d in diseases
        },
        "limitations": cfg.get("population_limitations"),
        "deferred": list(cfg.get("deferred", [])),
        "evaluated_at_utc": datetime.now(timezone.utc).isoformat(),
    }
    summary_path = reports_dir() / "evaluation" / "phase4e_summary.json"
    _json_dump(summary_path, summary)
    summary["summary_path"] = str(summary_path.relative_to(ml_root()))
    return {"summary": summary, "results": results}
