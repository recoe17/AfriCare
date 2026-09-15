"""Phase 4C Logistic Regression tests — no Decision Tree, no test-set evaluation."""

from __future__ import annotations

import json
import sys
from pathlib import Path

import pandas as pd
import pytest

ML_ROOT = Path(__file__).resolve().parents[1]
SRC_ROOT = ML_ROOT / "src"
if str(SRC_ROOT) not in sys.path:
    sys.path.insert(0, str(SRC_ROOT))

from training.dataset_loader import (  # noqa: E402
    DatasetContractError,
    assert_test_split_unused,
    load_prepared_disease,
)
from training.logistic_regression import (  # noqa: E402
    build_logistic_regression_pipeline,
    load_logistic_regression_config,
    train_logistic_regression_for_disease,
)

PROCESSED = ML_ROOT / "data" / "processed"
has_prepared = all(
    (PROCESSED / d / "manifest.json").exists()
    for d in ("diabetes", "hypertension", "cardiovascular_disease")
)


def test_lr_config_baseline_fields() -> None:
    cfg = load_logistic_regression_config()
    assert cfg["algorithm"] == "logistic_regression"
    assert cfg["random_state"] == 42
    assert cfg["class_weight"] == "balanced"
    assert cfg["decision_threshold"] == 0.5
    assert "test" in cfg["forbidden_metric_splits"]


def test_pipeline_builds_with_scaled_preprocessor() -> None:
    pipe = build_logistic_regression_pipeline(
        numeric_features=["BMI", "Age"],
        categorical_features=["Sex"],
    )
    names = [n for n, _ in pipe.steps]
    assert names == ["preprocessor", "classifier"]
    X = pd.DataFrame({"BMI": [22.0, 28.0, 31.0, 19.0], "Age": [4, 7, 9, 3], "Sex": [0, 1, 0, 1]})
    y = pd.Series([0, 1, 1, 0])
    pipe.fit(X, y)
    proba = pipe.predict_proba(X)
    assert proba.shape == (4, 2)


def test_assert_test_split_unused() -> None:
    assert_test_split_unused({"metrics": {"train": {}, "validation": {}}})
    with pytest.raises(DatasetContractError):
        assert_test_split_unused({"metrics": {"test": {"accuracy": 1.0}}})


@pytest.mark.skipif(not has_prepared, reason="Phase 4B processed data missing")
def test_load_prepared_disease_excludes_test_by_default() -> None:
    data = load_prepared_disease("cardiovascular_disease", include_test=False)
    assert data.X_test is None
    assert data.y_test is None
    assert len(data.X_train) > 0
    assert set(data.X_train.columns) == set(data.research_features)


@pytest.mark.skipif(not has_prepared, reason="Phase 4B processed data missing")
def test_train_cvd_logistic_regression_baseline() -> None:
    report = train_logistic_regression_for_disease("cardiovascular_disease")
    assert report["test_set_used"] is False
    assert "test" not in report["metrics"]
    assert "train" in report["metrics"]
    assert "validation" in report["metrics"]
    assert report["hyperparameters"]["class_weight"] == "balanced"
    model_path = ML_ROOT / report["artefact_paths"]["model"]
    assert model_path.exists()
    meta = json.loads((ML_ROOT / report["artefact_paths"]["metadata"]).read_text())
    assert meta["test_set_used"] is False
    assert meta["algorithm"] == "logistic_regression"
