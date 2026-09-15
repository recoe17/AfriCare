"""Phase 4E held-out evaluation tests — no retraining, no threshold tuning."""

from __future__ import annotations

import json
import sys
from pathlib import Path

import numpy as np
import pytest

ML_ROOT = Path(__file__).resolve().parents[1]
SRC_ROOT = ML_ROOT / "src"
if str(SRC_ROOT) not in sys.path:
    sys.path.insert(0, str(SRC_ROOT))

from evaluation.artifact_loader import (  # noqa: E402
    load_model_artifact,
    load_phase4e_config,
)
from evaluation.evaluate import evaluate_disease, evaluate_model_on_test  # noqa: E402
from evaluation.metrics import compute_classification_metrics  # noqa: E402
from evaluation.uncertainty import assert_ci_ordering, bootstrap_metric_cis  # noqa: E402
from training.dataset_loader import load_prepared_disease  # noqa: E402

PROCESSED = ML_ROOT / "data" / "processed"
MODELS = ML_ROOT / "models"
has_prepared = all(
    (PROCESSED / d / "manifest.json").exists() for d in ("diabetes", "hypertension", "cardiovascular_disease")
)
has_models = all(
    (MODELS / alg / d / "model.joblib").exists()
    for alg in ("logistic_regression", "decision_tree")
    for d in ("diabetes", "hypertension", "cardiovascular_disease")
)


def test_phase4e_config() -> None:
    cfg = load_phase4e_config()
    assert cfg["threshold"] == 0.5
    assert cfg["random_state"] == 42
    assert cfg["experiment_ids"]["logistic_regression"]["diabetes"] == "LR-DIABETES-001"
    assert cfg["experiment_ids"]["decision_tree"]["diabetes"] == "DT-DIABETES-001"
    assert "threshold_optimization" in cfg["deferred"]


def test_metrics_and_confusion_sum() -> None:
    y_true = np.array([0, 0, 1, 1, 1, 0, 1, 0])
    y_prob = np.array([0.1, 0.4, 0.6, 0.9, 0.55, 0.2, 0.7, 0.45])
    out = compute_classification_metrics(y_true, y_prob, threshold=0.5)
    cm = out["confusion_matrix"]
    assert cm["tn"] + cm["fp"] + cm["fn"] + cm["tp"] == len(y_true)
    for key in ("accuracy", "precision", "recall", "specificity", "f1", "roc_auc", "pr_auc", "brier_score"):
        assert 0.0 <= out["metrics"][key] <= 1.0


def test_bootstrap_reproducible_and_ordered() -> None:
    rng = np.random.default_rng(0)
    y_true = rng.integers(0, 2, size=80)
    y_prob = rng.random(80)
    a = bootstrap_metric_cis(y_true, y_prob, n_resamples=50, random_state=42)
    b = bootstrap_metric_cis(y_true, y_prob, n_resamples=50, random_state=42)
    assert a["intervals"]["accuracy"] == b["intervals"]["accuracy"]
    assert_ci_ordering(a["intervals"])


@pytest.mark.skipif(not (has_prepared and has_models), reason="prepared data or models missing")
def test_load_test_split_cvd() -> None:
    data = load_prepared_disease("cardiovascular_disease", include_test=True)
    assert data.X_test is not None and data.y_test is not None
    assert len(data.X_test) == int(data.manifest["split"]["n_test"])
    assert set(data.y_test.unique()).issubset({0, 1})
    assert list(data.X_test.columns) == list(data.manifest["features"]["research"])


@pytest.mark.skipif(not has_models, reason="model artefacts missing")
def test_artifact_loading_contract() -> None:
    lr = load_model_artifact("logistic_regression", "cardiovascular_disease")
    dt = load_model_artifact("decision_tree", "cardiovascular_disease")
    assert lr.experiment_id == "LR-CVD-001"
    assert dt.experiment_id == "DT-CVD-001"
    assert lr.metadata["disease"] == "cardiovascular_disease"
    assert dt.metadata["algorithm"] == "decision_tree"


@pytest.mark.skipif(not (has_prepared and has_models), reason="prepared data or models missing")
def test_evaluate_cvd_no_retrain_and_fair_comparison() -> None:
    lr_path = MODELS / "logistic_regression" / "cardiovascular_disease" / "model.joblib"
    dt_path = MODELS / "decision_tree" / "cardiovascular_disease" / "model.joblib"
    lr_mtime = lr_path.stat().st_mtime
    dt_mtime = dt_path.stat().st_mtime

    result = evaluate_disease("cardiovascular_disease")
    lr = result["logistic_regression"]
    dt = result["decision_tree"]

    assert lr["split"] == "held_out_test"
    assert dt["split"] == "held_out_test"
    assert lr["test_rows"] == dt["test_rows"]
    assert lr["threshold"] == 0.5
    assert dt["threshold"] == 0.5
    assert lr["models_retrained"] is False
    assert dt["models_retrained"] is False
    assert lr["preprocessing_fitted_on_test"] is False
    cm = lr["confusion_matrix"]
    assert cm["tn"] + cm["fp"] + cm["fn"] + cm["tp"] == lr["test_rows"]
    assert "cvd_limitations" in lr
    assert result["comparison"]["candidate_recommendation"]["algorithm"] == "no clear winner"

    assert lr_path.stat().st_mtime == lr_mtime
    assert dt_path.stat().st_mtime == dt_mtime

    # Reproducibility of point metrics
    again = evaluate_model_on_test(
        "logistic_regression",
        "cardiovascular_disease",
        X_test=load_prepared_disease("cardiovascular_disease", include_test=True).X_test,
        y_test=load_prepared_disease("cardiovascular_disease", include_test=True).y_test,
        manifest=load_prepared_disease("cardiovascular_disease", include_test=True).manifest,
    )
    assert again["metrics"]["roc_auc"] == pytest.approx(lr["metrics"]["roc_auc"])
