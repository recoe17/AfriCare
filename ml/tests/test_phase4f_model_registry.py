"""Phase 4F model registry tests — no retraining, no arbitrary path loading."""

from __future__ import annotations

import json
import sys
from pathlib import Path

import pytest

ML_ROOT = Path(__file__).resolve().parents[1]
SRC_ROOT = ML_ROOT / "src"
if str(SRC_ROOT) not in sys.path:
    sys.path.insert(0, str(SRC_ROOT))

from registry.build import build_model_registry  # noqa: E402
from registry.exceptions import (  # noqa: E402
    RegistryIntegrityError,
    RegistryNotFoundError,
    RegistrySecurityError,
)
from registry.integrity import sha256_file, verify_artifact  # noqa: E402
from registry.loader import ModelLoader, round_trip_predict  # noqa: E402
from registry.registry import ModelRegistry  # noqa: E402
from registry.security import validate_model_id  # noqa: E402

REGISTRY_PATH = ML_ROOT / "models" / "model_registry.json"
EXPECTED_IDS = {
    "LR-DIABETES-001",
    "LR-HYPERTENSION-001",
    "LR-CVD-001",
    "DT-DIABETES-001",
    "DT-HYPERTENSION-001",
    "DT-CVD-001",
}
has_registry = REGISTRY_PATH.exists()
has_models = all(
    (ML_ROOT / "models" / alg / disease / "model.joblib").exists()
    for alg, diseases in (
        ("logistic_regression", ("diabetes", "hypertension", "cardiovascular_disease")),
        ("decision_tree", ("diabetes", "hypertension", "cardiovascular_disease")),
    )
    for disease in diseases
)


def test_model_id_security() -> None:
    assert validate_model_id("LR-DIABETES-001") == "LR-DIABETES-001"
    with pytest.raises(RegistrySecurityError):
        validate_model_id("../etc/passwd")
    with pytest.raises(RegistrySecurityError):
        validate_model_id("bad id")


@pytest.mark.skipif(not has_models, reason="model artefacts missing")
def test_build_registry_unique_ids() -> None:
    registry = build_model_registry(write=True)
    ids = {m["model_id"] for m in registry["models"]}
    assert ids == EXPECTED_IDS
    assert REGISTRY_PATH.exists()


@pytest.mark.skipif(not has_registry, reason="registry not built")
def test_registry_loads_and_ids_unique() -> None:
    reg = ModelRegistry(REGISTRY_PATH)
    models = reg.list_models()
    ids = [m["model_id"] for m in models]
    assert len(ids) == len(set(ids)) == 6
    assert set(ids) == EXPECTED_IDS


@pytest.mark.skipif(not has_registry, reason="registry not built")
def test_checksum_passes_for_all_models() -> None:
    reg = ModelRegistry(REGISTRY_PATH)
    for model_id in EXPECTED_IDS:
        assert reg.verify(model_id) is True


@pytest.mark.skipif(not has_registry, reason="registry not built")
def test_checksum_mismatch_fails() -> None:
    reg = ModelRegistry(REGISTRY_PATH)
    entry = reg.get_entry("LR-DIABETES-001")
    path = ML_ROOT / entry["artifact_path"]
    with pytest.raises(RegistryIntegrityError):
        verify_artifact(path, "0" * 64)


@pytest.mark.skipif(not has_registry, reason="registry not built")
def test_invalid_model_id_fails() -> None:
    reg = ModelRegistry(REGISTRY_PATH)
    with pytest.raises(RegistrySecurityError):
        reg.get_entry("../secrets")
    with pytest.raises(RegistryNotFoundError):
        reg.get_entry("LR-NOT-REAL-999")


@pytest.mark.skipif(not has_registry, reason="registry not built")
def test_metadata_contract_fields() -> None:
    reg = ModelRegistry(REGISTRY_PATH)
    entry = reg.get_entry("DT-DIABETES-001")
    assert entry["algorithm"] == "decision_tree"
    assert entry["disease"] == "diabetes"
    assert entry["feature_schema_version"] == "0.1.0-research"
    assert entry["preprocessing_version"] == "phase4b-0.1.0"
    assert entry["target_definition"]["schema_id"] == "diabetes_binary_v1"
    assert entry["classification_threshold"] == 0.5
    assert (ML_ROOT / entry["evaluation_report"]).exists()


@pytest.mark.skipif(not has_registry, reason="registry not built")
def test_lifecycle_statuses() -> None:
    reg = ModelRegistry(REGISTRY_PATH)
    assert reg.get_entry("LR-DIABETES-001")["status"] == "CANDIDATE"
    assert reg.get_entry("DT-DIABETES-001")["status"] == "RESEARCH_BASELINE"
    assert reg.get_entry("LR-CVD-001")["status"] == "CANDIDATE"
    assert reg.get_entry("DT-CVD-001")["status"] == "CANDIDATE"


@pytest.mark.skipif(not has_registry, reason="registry not built")
def test_arbitrary_path_loading_rejected() -> None:
    loader = ModelLoader(ModelRegistry(REGISTRY_PATH))
    with pytest.raises(RegistrySecurityError):
        loader.load_from_path("models/logistic_regression/diabetes/model.joblib")


@pytest.mark.skipif(not has_registry, reason="registry not built")
def test_round_trip_prediction_structure() -> None:
    loader = ModelLoader(ModelRegistry(REGISTRY_PATH))
    for model_id in EXPECTED_IDS:
        loaded = loader.get_model(model_id)
        out = round_trip_predict(loaded)
        assert "predicted_class" in out
        assert 0.0 <= out["positive_class_probability"] <= 1.0
        assert out["output_type"] == "model_estimated_risk"


@pytest.mark.skipif(not has_registry, reason="registry not built")
def test_loader_cache_and_reproducibility() -> None:
    loader = ModelLoader(ModelRegistry(REGISTRY_PATH))
    a = loader.get_model("LR-CVD-001")
    b = loader.get_model("LR-CVD-001")
    assert a is b
    out1 = round_trip_predict(a)
    out2 = round_trip_predict(b)
    assert out1 == out2


@pytest.mark.skipif(not has_registry, reason="registry not built")
def test_registry_json_has_sha256() -> None:
    data = json.loads(REGISTRY_PATH.read_text())
    for entry in data["models"]:
        path = ML_ROOT / entry["artifact_path"]
        assert entry["artifact_sha256"] == sha256_file(path)
