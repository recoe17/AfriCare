# AfriCare ML API

Independent FastAPI service for machine-learning inference (Phase 4G).

## Endpoints

| Method | Path | Auth |
|--------|------|------|
| GET | `/ml/v1/health` | No |
| GET | `/ml/v1/ready` | No |
| POST | `/ml/v1/predict` | Yes (`X-ML-Service-Token`) |

Outputs are **model-estimated risk/classification**, not diagnoses.

## Local run (venv)

```bash
cd services/ml-api
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
export ML_API_SERVICE_TOKEN=your-dev-token
export AFRICARE_ML_ROOT="$(cd ../.. && pwd)/ml"
export PYTHONPATH="$AFRICARE_ML_ROOT/src"
uvicorn app.main:app --reload --port 8000
```

## Docker

From the repository root:

```bash
docker compose up -d --build ml-api
```

Mounts `./ml` read-only for registry artefacts.

## Tests

```bash
export ML_API_SERVICE_TOKEN=test-ml-service-token-phase4g
export AFRICARE_ML_ROOT="$(cd ../.. && pwd)/ml"
export RATE_LIMIT_ENABLED=false
export PYTHONPATH="$AFRICARE_ML_ROOT/src"
pytest -q
```

See `docs/ML_PHASE4G_FASTAPI_SERVICE.md`.
