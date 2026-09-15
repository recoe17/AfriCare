"""Phase 4B tests — preparation, leakage, splits, pipelines. No model training."""

from __future__ import annotations

import sys
from pathlib import Path

import pandas as pd
import pytest

ML_ROOT = Path(__file__).resolve().parents[1]
SRC_ROOT = ML_ROOT / "src"
if str(SRC_ROOT) not in sys.path:
    sys.path.insert(0, str(SRC_ROOT))

from common.config import load_disease_config, load_experiment_defaults  # noqa: E402
from preprocessing.age import AgeDerivationError, age_years_at  # noqa: E402
from preprocessing.ingestion import (  # noqa: E402
    IngestionError,
    load_cleveland_raw,
    load_diabetes_raw,
)
from preprocessing.leakage import assert_no_target_in_features, audit_features  # noqa: E402
from preprocessing.pipelines import build_feature_preprocessor  # noqa: E402
from preprocessing.splitting import stratified_train_val_test_split  # noqa: E402
from preprocessing.targets import (  # noqa: E402
    prepare_cvd_target,
    prepare_diabetes_target,
    prepare_hypertension_target,
)

RAW_DIABETES = ML_ROOT / "data" / "raw" / "cdc_diabetes_health_indicators.csv"
RAW_CLEVELAND = ML_ROOT / "data" / "raw" / "processed.cleveland.data"
has_raw = RAW_DIABETES.exists() and RAW_CLEVELAND.exists()


def _tiny_brfss(n: int = 40) -> pd.DataFrame:
    rows = []
    for i in range(n):
        rows.append(
            {
                "HighBP": i % 2,
                "HighChol": i % 2,
                "CholCheck": 1,
                "BMI": 20 + (i % 10),
                "Smoker": i % 2,
                "Stroke": 0,
                "HeartDiseaseorAttack": i % 3 == 0,
                "PhysActivity": 1,
                "Fruits": 1,
                "Veggies": 1,
                "HvyAlcoholConsump": 0,
                "AnyHealthcare": 1,
                "NoDocbcCost": 0,
                "GenHlth": 1 + (i % 5),
                "MentHlth": i % 7,
                "PhysHlth": i % 5,
                "DiffWalk": 0,
                "Sex": i % 2,
                "Age": 5 + (i % 8),
                "Education": 3,
                "Income": 4,
                "Diabetes_binary": 1 if i % 4 == 0 else 0,
            }
        )
    return pd.DataFrame(rows)


def test_hypertension_phase4b_decision_is_approved() -> None:
    cfg = load_disease_config("hypertension")
    assert cfg["phase_4b_decision"] == "APPROVED"


def test_diabetes_and_cvd_approved() -> None:
    assert load_disease_config("diabetes")["phase_4b_decision"] == "APPROVED"
    assert load_disease_config("cardiovascular_disease")["phase_4b_decision"] == "APPROVED"


def test_target_preparation_diabetes_fixture() -> None:
    frame = _tiny_brfss()
    result = prepare_diabetes_target(frame)
    assert set(result.y.unique()).issubset({0, 1})
    assert result.definition["not_a_clinical_diagnosis"] is True


def test_target_preparation_hypertension_fixture() -> None:
    frame = _tiny_brfss()
    result = prepare_hypertension_target(frame)
    assert set(result.y.unique()).issubset({0, 1})
    assert result.definition["source_column"] == "HighBP"


def test_target_preparation_cvd_fixture() -> None:
    frame = pd.DataFrame({"num": [0, 1, 2, 3, 4, 0, 1, 0]})
    result = prepare_cvd_target(frame)
    assert list(result.y) == [0, 1, 1, 1, 1, 0, 1, 0]


def test_leakage_rejects_target_as_feature() -> None:
    audit = audit_features(
        dataset="test",
        candidate_features=["BMI", "HighBP", "Age"],
        target_column="HighBP",
    )
    assert "HighBP" not in audit.retained_features
    assert "HighBP" in audit.excluded_features
    with pytest.raises(ValueError):
        assert_no_target_in_features(["BMI", "HighBP"], "HighBP")


def test_split_is_deterministic_and_stratified() -> None:
    frame = _tiny_brfss(80)
    y = frame["Diabetes_binary"]
    X = frame.drop(columns=["Diabetes_binary"])
    defaults = load_experiment_defaults()
    a = stratified_train_val_test_split(
        X, y, random_seed=int(defaults["random_seed"])
    )
    b = stratified_train_val_test_split(
        X, y, random_seed=int(defaults["random_seed"])
    )
    pd.testing.assert_frame_equal(a.X_train.reset_index(drop=True), b.X_train.reset_index(drop=True))
    assert set(a.y_train.unique()) == {0, 1}
    assert set(a.y_test.unique()) == {0, 1}


def test_preprocessor_builds_without_classifier() -> None:
    frame = _tiny_brfss(50)
    y = frame["Diabetes_binary"]
    X = frame[["BMI", "Age", "Sex", "GenHlth"]]
    split = stratified_train_val_test_split(X, y, random_seed=42)
    pre = build_feature_preprocessor(
        numeric_features=["BMI", "Age", "Sex", "GenHlth"],
        categorical_features=[],
        scale_numeric=True,
    )
    Xt = pre.fit_transform(split.X_train)
    assert Xt.shape[0] == len(split.X_train)
    assert Xt.shape[1] >= 1


def test_age_derivation() -> None:
    assert age_years_at("1990-06-15", "2026-06-14") == 35
    assert age_years_at("1990-06-15", "2026-06-15") == 36
    with pytest.raises(AgeDerivationError):
        age_years_at("2030-01-01", "2026-01-01")


def test_unapproved_hypertension_cannot_prepare(monkeypatch: pytest.MonkeyPatch) -> None:
    from preprocessing import prepare as prepare_mod

    def fake_cfg(key: str):
        cfg = load_disease_config(key)
        if key == "hypertension":
            cfg = {**cfg, "phase_4b_decision": "PENDING_DATASET_SELECTION"}
        return cfg

    monkeypatch.setattr(prepare_mod, "load_disease_config", fake_cfg)
    with pytest.raises(IngestionError):
        prepare_mod.prepare_hypertension()


@pytest.mark.skipif(not has_raw, reason="Raw datasets not acquired")
def test_raw_diabetes_ingestion() -> None:
    frame, report = load_diabetes_raw()
    assert report.n_rows > 1000
    assert "Diabetes_binary" in frame.columns
    assert "BMI" in frame.columns


@pytest.mark.skipif(not has_raw, reason="Raw datasets not acquired")
def test_raw_cleveland_ingestion() -> None:
    frame, report = load_cleveland_raw()
    assert report.n_rows == 303
    assert frame["num"].notna().all()


@pytest.mark.skipif(not has_raw, reason="Raw datasets not acquired")
def test_end_to_end_prepare_creates_manifests_without_models() -> None:
    from preprocessing.prepare import prepare_all

    payload = prepare_all()
    assert payload["summary"]["training_runs"] == "NONE"
    assert payload["summary"]["hypertension_status"] == "APPROVED"
    for disease in ("diabetes", "hypertension", "cardiovascular_disease"):
        manifest = ML_ROOT / "data" / "processed" / disease / "manifest.json"
        assert manifest.exists()
    models = list((ML_ROOT / "models").glob("*.joblib")) + list(
        (ML_ROOT / "models").glob("*.pkl")
    )
    assert models == []
