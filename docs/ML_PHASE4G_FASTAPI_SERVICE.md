# Phase 4G — FastAPI ML Inference Service

**Status:** Complete  
**Next.js integration:** Phase 4H — see `docs/ML_PHASE4H_NEXTJS_INTEGRATION.md`  
**RiskAssessment / RiskPrediction writes:** NONE  
**Prisma schema / migrations:** NO

---

## Objective

Expose Phase 4F registered models through an authenticated internal FastAPI service for **model-estimated risk/classification**.

## Architecture

```text
Trusted application (future Phase 4H)
        │  X-ML-Service-Token
        ▼
services/ml-api (FastAPI)
        │  model_id only
        ▼
Phase 4F ModelRegistry / ModelLoader
        │  SHA-256 verify → load Pipeline
        ▼
scikit-learn predict_proba
```

Next.js remains the clinical application layer. FastAPI does **not** connect to PostgreSQL.

## Endpoints

| Method | Path | Auth | Purpose |
|--------|------|------|---------|
| GET | `/ml/v1/health` | No | Liveness |
| GET | `/ml/v1/ready` | No | Registry accessibility |
| POST | `/ml/v1/predict` | **Required** | Inference |

## Authentication

Service-to-service credential via environment:

- `ML_API_SERVICE_TOKEN` (project convention)
- or `ML_SERVICE_API_KEY` (alias)

Send as:

```http
X-ML-Service-Token: <token>
```

or:

```http
Authorization: Bearer <token>
```

Compared with `hmac.compare_digest`. Credentials are never logged or returned.

## Request

```json
{
  "model_id": "LR-DIABETES-001",
  "features": { "...": 0 }
}
```

Rules:

- `model_id` must be a registered Phase 4F ID (no paths)
- Feature keys must **exactly** match the model contract
- Unexpected / missing features → 422
- Client **must not** supply `threshold` or `artifact_path`

## Response

```json
{
  "model_id": "LR-DIABETES-001",
  "algorithm": "logistic_regression",
  "disease": "diabetes",
  "risk_probability": 0.73,
  "risk_class": 1,
  "threshold": 0.5,
  "prediction_type": "model_estimated_risk_classification",
  "clinical_boundary": "Decision-support output only — not a clinical diagnosis..."
}
```

`risk_class` uses the **registry threshold** (0.50).  
`0` = negative classification; `1` = positive classification per Phase 4B target semantics (survey/angiographic indicators — **not** clinical diagnoses).

## Supported models

| Model ID | Status |
|----------|--------|
| LR-DIABETES-001 | CANDIDATE |
| DT-DIABETES-001 | RESEARCH_BASELINE |
| LR-HYPERTENSION-001 | CANDIDATE |
| DT-HYPERTENSION-001 | RESEARCH_BASELINE |
| LR-CVD-001 | CANDIDATE |
| DT-CVD-001 | CANDIDATE |

**CVD:** Phase 4E found no clear winner (small test n≈61). Both models remain candidates. No default CVD production model.

`RETIRED` models are rejected (403).

## Security

- Registry integrity (SHA-256) before inference
- Fail closed on checksum / contract mismatch (503)
- Path traversal rejected
- Arbitrary artifact paths rejected
- Request body size limit (~32 KiB)
- Process-local rate limit (not distributed)
- No patient identifiers logged
- Sanitized error bodies (no stack traces / filesystem paths)

## Local run

```bash
cd services/ml-api
source .venv/bin/activate
pip install -r requirements.txt
export ML_API_SERVICE_TOKEN=...
export AFRICARE_ML_ROOT=../../ml   # or absolute path
export PYTHONPATH=../../ml/src
uvicorn app.main:app --reload --port 8000
```

```bash
curl -s http://localhost:8000/ml/v1/health
curl -s -X POST http://localhost:8000/ml/v1/predict \
  -H "X-ML-Service-Token: $ML_API_SERVICE_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"model_id":"LR-CVD-001","features":{...}}'
```

## Tests

```bash
cd services/ml-api
source .venv/bin/activate
export ML_API_SERVICE_TOKEN=test-ml-service-token-phase4g
export AFRICARE_ML_ROOT=../../ml
export RATE_LIMIT_ENABLED=false
export PYTHONPATH=../../ml/src
pytest -q
```

## Docker

`docker-compose` mounts `./ml` read-only at `/ml` and sets `AFRICARE_ML_ROOT` / `PYTHONPATH`.

## Deferred to Phase 4H+

- Next.js → FastAPI integration
- RiskAssessment / RiskPrediction persistence
- Clinical risk UI
- Explainability UI

## Stop line

**PHASE 4G COMPLETE / PHASE 4H NOT STARTED**
