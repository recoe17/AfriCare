# AfriCare

**AfriCare:** An AI-Powered Medical Records Management and Health Risk Prediction System for the Zimbabwean Healthcare Context.

**Current phase:** Phase 7 — Integration, Testing & Evaluation (Phases 0–6 complete). This is not a claim of production readiness or Zimbabwean clinical validation. See `docs/PHASE7_INTEGRATION_TESTING_EVALUATION.md`.  
**Application layer:** Next.js (App Router) — **not NestJS**  
**ML layer:** Separate Python FastAPI service (`/ml/v1/health`, `/ml/v1/ready`, `/ml/v1/predict`); research under `ml/`  
**Risk APIs:** `POST/GET /api/v1/risk-assessments` (server → FastAPI; no browser ML token)

---

## Architecture (summary)

```
Next.js (UI + API + business logic)
    ↓
PostgreSQL (Prisma)
    ↓
FastAPI ML service (independent)
```

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

---

## Prerequisites

- Node.js 20+
- Python 3.11+ (3.12 recommended for ML API)
- Docker + Docker Compose (PostgreSQL and ML API containers)
- npm

---

## Quick start

### 1. Environment

```bash
cp .env.example .env
```

### 2. Install Next.js dependencies

```bash
npm install
npx prisma generate
```

### 3. Start infrastructure (PostgreSQL + ML API)

```bash
docker compose up -d --build
```

### 4. Run Next.js

```bash
npm run dev
```

### 5. Health checks

```bash
curl http://localhost:3000/api/v1/health
curl http://localhost:8000/ml/v1/health
```

### ML API without Docker

**Option A — Python venv**

```bash
cd services/ml-api
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

**Option B — Conda** (useful if PyPI is slow/unreliable)

```bash
cd services/ml-api
conda create -y -p ./.conda-env python=3.12 fastapi uvicorn pydantic pydantic-settings httpx pytest -c conda-forge
./.conda-env/bin/uvicorn app.main:app --reload --port 8000
```

See also [services/ml-api/README.md](services/ml-api/README.md).

---

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start Next.js (development) |
| `npm run build` | Production build |
| `npm run lint` | ESLint |
| `npm run format` | Prettier |
| `npm test` | Vitest (application / API tests) |
| `npm run db:generate` | Prisma client generate |

ML research foundation tests (Phase 4A):

```bash
cd ml
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
pytest
```

ML API tests:

```bash
cd services/ml-api
source .venv/bin/activate
pytest
```

---

## Phase status (summary)

| Area | Status |
|------|--------|
| Phases 0–3 | Complete (foundation → clinical record integration) |
| Phase 4A | ML data & research foundation |
| Phase 4B | Dataset preparation & feature engineering |
| Phase 4C | Logistic Regression baselines |
| Phase 4D | Decision Tree baselines |
| Phase 4E | Held-out evaluation & LR vs DT comparison |
| Phase 4F | Model registry & persistence |
| Phase 4G | FastAPI ML inference service |
| Phase 4H+ | Not started (no Next.js risk UI yet) |

---

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [API](docs/API.md)
- [ML data foundation (4A)](docs/ML_DATA_FOUNDATION.md)
- [ML Phase 4B preparation](docs/ML_PHASE4B_PREPARATION.md)
- [ML Phase 4C Logistic Regression](docs/ML_PHASE4C_LOGISTIC_REGRESSION.md)
- [ML Phase 4D Decision Tree](docs/ML_PHASE4D_DECISION_TREE.md)
- [ML Phase 4E Model Evaluation](docs/ML_PHASE4E_MODEL_EVALUATION.md)
- [ML Phase 4F Model Versioning](docs/ML_PHASE4F_MODEL_VERSIONING.md)
- [ML Phase 4G FastAPI Service](docs/ML_PHASE4G_FASTAPI_SERVICE.md)
- [ML experiments](docs/ML_EXPERIMENTS.md)
- [Dataset comparison](docs/datasets/DATASET_COMPARISON.md)
- [Clinical record integration](docs/CLINICAL_RECORD_INTEGRATION.md)
- [Surveillance](docs/SURVEILLANCE.md)
- [Security](docs/SECURITY.md)

---

## Medical safety

AfriCare provides **decision support**. Predictions and surveillance outputs are not clinical diagnoses and always require human clinical / epidemiological assessment.
