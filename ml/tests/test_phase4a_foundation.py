"""Phase 4A foundation tests — configs, paths, language boundary. No training."""

from __future__ import annotations

import sys
from pathlib import Path

import pytest

ML_ROOT = Path(__file__).resolve().parents[1]
SRC_ROOT = ML_ROOT / "src"
if str(SRC_ROOT) not in sys.path:
    sys.path.insert(0, str(SRC_ROOT))

from common import (  # noqa: E402
    ALGORITHMS,
    CLINICAL_BOUNDARY_STATEMENT,
    DEFAULT_RANDOM_SEED,
    DISEASE_KEYS,
    DISCLAIMER_CODE,
    assert_decision_support_language,
    list_disease_keys,
    load_disease_config,
    load_experiment_defaults,
    load_feature_schema,
    ml_root,
)


def test_ml_root_points_at_ml_directory() -> None:
    assert ml_root().name == "ml"
    assert (ml_root() / "configs" / "experiment.defaults.yaml").exists()


def test_experiment_defaults_have_reproducibility_fields() -> None:
    defaults = load_experiment_defaults()
    assert defaults["random_seed"] == DEFAULT_RANDOM_SEED
    assert defaults["feature_schema_version"] == "0.1.0-research"
    assert set(defaults["algorithms"]) == set(ALGORITHMS)
    assert set(defaults["diseases"]) == set(DISEASE_KEYS)
    assert defaults["split"]["method"] == "stratified_holdout"


def test_disease_configs_exist_and_reference_feature_schemas() -> None:
    keys = list_disease_keys()
    assert set(keys) == set(DISEASE_KEYS)

    for key in keys:
        cfg = load_disease_config(key)
        assert cfg["disease_key"] == key
        assert cfg["task"] == "binary_classification"
        assert cfg["prediction_type"] == "model_estimated_risk"
        assert "provenance_doc" in cfg
        schema = load_feature_schema(cfg["feature_schema_file"])
        assert "features" in schema
        assert isinstance(schema["features"], list)
        assert len(schema["features"]) > 0
        feature_names = {f["name"] for f in schema["features"]}
        target_col = cfg["target"]["column"]
        assert target_col not in feature_names


def test_hypertension_excludes_target_from_features() -> None:
    cfg = load_disease_config("hypertension")
    schema = load_feature_schema(cfg["feature_schema_file"])
    names = {f["name"] for f in schema["features"]}
    assert "HighBP" not in names
    assert "HighBP" in schema.get("excluded_from_features", [])


def test_clinical_boundary_language() -> None:
    assert "decision-support" in CLINICAL_BOUNDARY_STATEMENT.lower()
    assert DISCLAIMER_CODE == "DECISION_SUPPORT_NOT_DIAGNOSIS"
    assert_decision_support_language("Predicted risk probability is moderate.")
    with pytest.raises(ValueError):
        assert_decision_support_language("The AI diagnosed the patient with diabetes.")


def test_no_trained_model_artefacts_required_in_phase_4a() -> None:
    models = ml_root() / "models"
    assert models.exists()
    joblibs = list(models.glob("*.joblib")) + list(models.glob("*.pkl"))
    assert joblibs == [], "Phase 4A must not introduce trained model files"
