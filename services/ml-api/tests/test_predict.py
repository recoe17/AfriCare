"""Phase 4G prediction endpoint tests."""

from __future__ import annotations

import json
import os
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

# Env must be set before importing app/settings.
os.environ["ML_API_SERVICE_TOKEN"] = "test-ml-service-token-phase4g"
os.environ["AFRICARE_ML_ROOT"] = str(Path(__file__).resolve().parents[3] / "ml")
os.environ["RATE_LIMIT_ENABLED"] = "false"

from app.core.config import get_settings  # noqa: E402
from app.core.ml_path import ensure_ml_research_path  # noqa: E402
from app.main import app  # noqa: E402
from app.services import predict_service  # noqa: E402
from tests.conftest import TEST_TOKEN, auth_headers  # noqa: E402

get_settings.cache_clear()
predict_service.reset_loader_for_tests()
ensure_ml_research_path(os.environ["AFRICARE_ML_ROOT"])

client = TestClient(app)
ML_ROOT = Path(os.environ["AFRICARE_ML_ROOT"])
REGISTRY = ML_ROOT / "models" / "model_registry.json"

has_registry = REGISTRY.exists()

MODEL_IDS = [
    "LR-DIABETES-001",
    "LR-HYPERTENSION-001",
    "LR-CVD-001",
    "DT-DIABETES-001",
    "DT-HYPERTENSION-001",
    "DT-CVD-001",
]


def _fixture_features(model_id: str) -> dict:
    ensure_ml_research_path(ML_ROOT)
    from common import paths as common_paths

    common_paths.ml_root = lambda: ML_ROOT  # type: ignore[method-assign]
    from registry.registry import ModelRegistry

    reg = ModelRegistry(REGISTRY)
    entry = reg.get_entry(model_id)
    return {name: 0 for name in entry["contract"]["input_features"]}


def test_health_still_works() -> None:
    response = client.get("/ml/v1/health")
    assert response.status_code == 200
    payload = response.json()
    assert payload["status"] == "ok"
    assert payload["service"] == "africare-ml-api"


@pytest.mark.skipif(not has_registry, reason="model registry missing")
def test_ready_endpoint() -> None:
    response = client.get("/ml/v1/ready")
    assert response.status_code == 200
    payload = response.json()
    assert payload["registry_accessible"] is True
    assert payload["models_registered"] == 6
    assert "artifact" not in json.dumps(payload).lower() or "path" not in payload


def test_predict_missing_auth() -> None:
    response = client.post(
        "/ml/v1/predict",
        json={"model_id": "LR-DIABETES-001", "features": {}},
    )
    assert response.status_code == 401
    assert "replace-with" not in response.text
    assert TEST_TOKEN not in response.text


def test_predict_invalid_auth() -> None:
    response = client.post(
        "/ml/v1/predict",
        headers={"X-ML-Service-Token": "wrong-token"},
        json={"model_id": "LR-DIABETES-001", "features": {}},
    )
    assert response.status_code == 401
    assert "wrong-token" not in response.text or response.json()["detail"]["error"] == "unauthorized"


def test_predict_path_traversal_model_id() -> None:
    response = client.post(
        "/ml/v1/predict",
        headers=auth_headers(),
        json={"model_id": "../etc/passwd", "features": {"a": 1}},
    )
    assert response.status_code == 422


def test_predict_unknown_model() -> None:
    response = client.post(
        "/ml/v1/predict",
        headers=auth_headers(),
        json={"model_id": "LR-NOT-REAL-999", "features": {"a": 1}},
    )
    assert response.status_code in {400, 404, 422}


def test_predict_rejects_client_threshold() -> None:
    response = client.post(
        "/ml/v1/predict",
        headers=auth_headers(),
        json={
            "model_id": "LR-DIABETES-001",
            "threshold": 0.1,
            "features": {"a": 1},
        },
    )
    assert response.status_code == 422


@pytest.mark.skipif(not has_registry, reason="model registry missing")
@pytest.mark.parametrize("model_id", MODEL_IDS)
def test_predict_all_registered_models(model_id: str) -> None:
    features = _fixture_features(model_id)
    response = client.post(
        "/ml/v1/predict",
        headers=auth_headers(**{"X-Correlation-ID": f"test-{model_id}"}),
        json={"model_id": model_id, "features": features},
    )
    assert response.status_code == 200, response.text
    payload = response.json()
    assert payload["model_id"] == model_id
    assert payload["prediction_type"] == "model_estimated_risk_classification"
    assert 0.0 <= payload["risk_probability"] <= 1.0
    assert payload["risk_class"] in (0, 1)
    assert payload["threshold"] == 0.5
    assert "clinical_boundary" in payload
    assert "diagnosed" not in payload["clinical_boundary"].lower()
    assert response.headers.get("X-Correlation-ID") == f"test-{model_id}"
    # Disease isolation from model_id
    entry_disease = {
        "LR-DIABETES-001": "diabetes",
        "DT-DIABETES-001": "diabetes",
        "LR-HYPERTENSION-001": "hypertension",
        "DT-HYPERTENSION-001": "hypertension",
        "LR-CVD-001": "cardiovascular_disease",
        "DT-CVD-001": "cardiovascular_disease",
    }[model_id]
    assert payload["disease"] == entry_disease


@pytest.mark.skipif(not has_registry, reason="model registry missing")
def test_predict_missing_feature_rejected() -> None:
    features = _fixture_features("LR-DIABETES-001")
    features.pop(next(iter(features)))
    response = client.post(
        "/ml/v1/predict",
        headers=auth_headers(),
        json={"model_id": "LR-DIABETES-001", "features": features},
    )
    assert response.status_code == 422
    assert response.json()["detail"]["error"] == "feature_validation"


@pytest.mark.skipif(not has_registry, reason="model registry missing")
def test_predict_unexpected_feature_rejected() -> None:
    features = _fixture_features("LR-DIABETES-001")
    features["not_a_real_feature"] = 1
    response = client.post(
        "/ml/v1/predict",
        headers=auth_headers(),
        json={"model_id": "LR-DIABETES-001", "features": features},
    )
    assert response.status_code == 422


@pytest.mark.skipif(not has_registry, reason="model registry missing")
def test_predict_invalid_type_rejected() -> None:
    features = _fixture_features("LR-CVD-001")
    first = next(iter(features))
    features[first] = "not-a-number"
    response = client.post(
        "/ml/v1/predict",
        headers=auth_headers(),
        json={"model_id": "LR-CVD-001", "features": features},
    )
    assert response.status_code == 422


@pytest.mark.skipif(not has_registry, reason="model registry missing")
def test_bearer_auth_accepted() -> None:
    features = _fixture_features("LR-CVD-001")
    response = client.post(
        "/ml/v1/predict",
        headers={"Authorization": f"Bearer {TEST_TOKEN}"},
        json={"model_id": "LR-CVD-001", "features": features},
    )
    assert response.status_code == 200


@pytest.mark.skipif(not has_registry, reason="model registry missing")
def test_response_does_not_leak_paths_or_secrets() -> None:
    features = _fixture_features("DT-CVD-001")
    response = client.post(
        "/ml/v1/predict",
        headers=auth_headers(),
        json={"model_id": "DT-CVD-001", "features": features},
    )
    text = response.text
    assert "model.joblib" not in text
    assert "artifact_path" not in text
    assert TEST_TOKEN not in text
    assert "/Users/" not in text
