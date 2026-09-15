"""Phase 4D Decision Tree tests — no LR comparison, no test-set evaluation."""

from __future__ import annotations

import json
import sys
from pathlib import Path

import pandas as pd
import pytest
from sklearn.tree import DecisionTreeClassifier

ML_ROOT = Path(__file__).resolve().parents[1]
SRC_ROOT = ML_ROOT / "src"
if str(SRC_ROOT) not in sys.path:
    sys.path.insert(0, str(SRC_ROOT))

from training.decision_tree import (  # noqa: E402
    build_decision_tree_pipeline,
    load_decision_tree_config,
    train_decision_tree_for_disease,
)
from training.dataset_loader import load_prepared_disease  # noqa: E402

PROCESSED = ML_ROOT / "data" / "processed"
has_prepared = all(
    (PROCESSED / d / "manifest.json").exists()
    for d in ("diabetes", "hypertension", "cardiovascular_disease")
)


def test_dt_config_baseline_fields() -> None:
    cfg = load_decision_tree_config()
    assert cfg["algorithm"] == "decision_tree"
    assert cfg["random_state"] == 42
    assert cfg["class_weight"] == "balanced"
    assert cfg["criterion"] == "gini"
    assert cfg["max_depth"] == 5
    assert cfg["decision_threshold"] == 0.5
    assert cfg["scale_numeric"] is False
    assert "test" in cfg["forbidden_metric_splits"]
    assert cfg["model_ids"]["diabetes"] == "DT-DIABETES-001"


def test_pipeline_builds_without_scaling() -> None:
    pipe = build_decision_tree_pipeline(
        numeric_features=["BMI", "Age"],
        categorical_features=["Sex"],
    )
    assert [n for n, _ in pipe.steps] == ["preprocessor", "classifier"]
    assert isinstance(pipe.named_steps["classifier"], DecisionTreeClassifier)

    X = pd.DataFrame(
        {"BMI": [22.0, 28.0, 31.0, 19.0], "Age": [4, 7, 9, 3], "Sex": [0, 1, 0, 1]}
    )
    y = pd.Series([0, 1, 1, 0])
    pipe.fit(X, y)
    num_pipe = pipe.named_steps["preprocessor"].named_transformers_["num"]
    step_names = [n for n, _ in num_pipe.steps]
    assert "scaler" not in step_names
    proba = pipe.predict_proba(X)
    assert proba.shape == (4, 2)
    assert ((proba >= 0) & (proba <= 1)).all()


@pytest.mark.skipif(not has_prepared, reason="Phase 4B processed data missing")
def test_train_cvd_decision_tree_baseline() -> None:
    report = train_decision_tree_for_disease("cardiovascular_disease")
    assert report["model_id"] == "DT-CVD-001"
    assert report["test_set_used"] is False
    assert report["compared_to_logistic_regression"] is False
    assert "test" not in report["metrics"]
    assert report["metrics_label"] == "VALIDATION BASELINE"
    assert report["hyperparameters"]["scale_numeric"] is False
    assert report["hyperparameters"]["max_depth"] == 5
    assert "tree_structure" in report
    assert report["tree_structure"]["actual_depth"] <= 5

    model_path = ML_ROOT / report["artefact_paths"]["model"]
    assert model_path.exists()
    meta = json.loads((ML_ROOT / report["artefact_paths"]["metadata"]).read_text())
    assert meta["algorithm"] == "decision_tree"
    assert meta["test_set_used"] is False


@pytest.mark.skipif(not has_prepared, reason="Phase 4B processed data missing")
def test_disease_not_cross_wired() -> None:
    data = load_prepared_disease("diabetes", include_test=False)
    assert data.manifest["disease"] == "diabetes"
    assert data.manifest["dataset_id"] == "cdc_diabetes_health_indicators_brfss2015"
    report = train_decision_tree_for_disease("diabetes")
    assert report["disease"] == "diabetes"
    assert report["dataset_id"] == data.manifest["dataset_id"]
    assert report["model_id"] == "DT-DIABETES-001"
