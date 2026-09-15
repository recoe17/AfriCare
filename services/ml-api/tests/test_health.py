from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_ml_health_returns_200() -> None:
    response = client.get("/ml/v1/health")
    assert response.status_code == 200
    payload = response.json()
    assert payload["status"] == "ok"
    assert payload["service"] == "africare-ml-api"
    assert "version" in payload
    assert "timestamp" in payload
