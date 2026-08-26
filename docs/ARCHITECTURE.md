# AfriCare Architecture

**Project:** AfriCare — AI-Powered Medical Records Management and Health Risk Prediction System for the Zimbabwean Healthcare Context  
**Phase:** 7 (integration, testing, and evaluation) complete for the existing system. Phases 0–6 remain in place. Production readiness and Zimbabwean clinical validation are not claimed.  
**Status:** Approved stack (Next.js application layer; no NestJS)

---

## 1. System architecture

AfriCare uses a **deliberately small** service footprint:

1. **One primary Next.js application** — UI, API routes, business logic, surveillance (future), RBAC (future), audit (future)
2. **One PostgreSQL database** — clinical and operational persistence via Prisma
3. **One Python FastAPI ML service** — supervised NCD risk inference (research/integration component)

```
                    AFRICARE
                       │
                       ▼
              ┌─────────────────┐
              │    Next.js      │
              │ Frontend        │
              │ Server Logic    │
              │ API Routes      │
              │ Business Logic  │
              └────────┬────────┘
                       │
                       ▼
                  PostgreSQL
                       │
                       └──────────────┐
                                      ▼
                              Python / FastAPI
                                      │
                                      ▼
                              Machine Learning
                        (Decision Tree | Logistic Regression)
```

This is **not** a microservices architecture. The ML service exists only because Python/scikit-learn is the appropriate environment for the Capstone ML research component.

---

## 2. Technology stack

| Layer | Technology |
|-------|------------|
| Web app | Next.js (App Router), React, TypeScript (strict) |
| UI | Tailwind CSS, shadcn/ui (introduced as needed) |
| Forms / validation | React Hook Form, Zod |
| Client data | TanStack Query (where appropriate) |
| Database | PostgreSQL + Prisma ORM |
| ML API | FastAPI, Uvicorn |
| ML research | scikit-learn, pandas, NumPy, joblib |
| DevOps (local) | Docker Compose (PostgreSQL + ML API), Git, ESLint, Prettier |

**Explicitly excluded:** NestJS, separate Express backend, Redis, Kafka, RabbitMQ, Kubernetes, GraphQL, unnecessary microservices.

---

## 3. Responsibilities

### Next.js

- User interface (App Router, Server Components, Client Components as needed)
- Versioned HTTP API (`/api/v1/...`) via Route Handlers
- Business logic in `server/services/`
- Data access in `server/repositories/` → Prisma → PostgreSQL
- Future: authentication, RBAC, EMR, surveillance engine, alerts, audit logging, reporting
- Orchestration of calls to the ML API (never embedding Python/sklearn in Node)

**Layering rule**

```
UI components
  → application / business logic (server/services)
    → data-access (server/repositories)
      → Prisma
        → PostgreSQL
```

Do not place complex business logic in React components.  
Do not scatter raw Prisma queries through the UI.

### PostgreSQL

- System of record for users, clinical data, surveillance cases, alerts, audit logs (schema approved in a later phase)
- Referential integrity via constraints and migrations
- Phase 0 contains only a bootstrap Prisma model so tooling works; **no clinical schema yet**

### FastAPI / ML service

- Independently deployable inference API under `/ml/v1/...`
- Loads trained joblib models in later phases
- Exposes health now; prediction endpoints later
- Must not claim diagnosis — outputs are **predicted risk / model output / decision support**

### ML research directory (`ml/`)

- Preprocessing, training, evaluation, and Capstone experiment artefacts
- Phase **4A** adds dataset provenance docs, disease/feature/target configs, research `requirements.txt`, and reproducibility defaults
- Produces models and real evaluation reports only in later Phase 4 sub-phases
- Distinct from the serving API (`services/ml-api/`)
- See `docs/ML_DATA_FOUNDATION.md`

---

## 4. Communication between components

| From | To | Protocol | Purpose |
|------|-----|----------|---------|
| Browser | Next.js | HTTPS/HTTP | UI + `/api/v1` |
| Next.js | PostgreSQL | Prisma / TCP | Persistence |
| Next.js | FastAPI ML | HTTP (internal) | Risk inference (Phase 4H, server-to-server) |
| Researchers | `ml/` scripts | CLI | Train/evaluate (later) |

Environment variables configure `DATABASE_URL` and `ML_API_URL`. Secrets never live in source control.

---

## 5. Medical safety (cross-cutting)

AfriCare is a **decision-support** system. Predictions and surveillance outputs must use language such as:

- Predicted Risk
- Risk Classification
- Model Output
- Decision Support
- Requires Clinical Assessment
- Outbreak indicator / threshold exceeded (surveillance)

Avoid claiming confirmed clinical diagnosis by the AI or system.

---

## 6. Phase boundaries (summary)

**Complete through Phase 3:** foundation, domain schema, auth/RBAC, clinical record management.

**Phase 4G:** FastAPI exposes authenticated `POST /ml/v1/predict` using the Phase 4F registry (SHA-256 integrity, model contracts).

**Phase 4H (current):** Next.js risk APIs call FastAPI server-to-server (`ML_API_URL` + `ML_API_SERVICE_TOKEN`), extract EMR features with prediction-time cutoffs, persist `RiskAssessment` / `RiskAssessmentDisease` / `RiskPrediction` transactionally. See `docs/ML_PHASE4H_NEXTJS_INTEGRATION.md`.

**Phase 4I (current):** Patient clinical record includes risk assessment request, results, and read-only history. See `docs/ML_PHASE4I_CLINICAL_UI_EXPLAINABILITY.md`.

**Phase 5:** Cholera and typhoid case recording and provisional rule-based signals. See `docs/PHASE5_CHOLERA_TYPHOID_SURVEILLANCE.md`.

**Dashboards:** Phase 6 reads assigned-facility aggregates. See `docs/PHASE6_DASHBOARDS_REPORTING.md`. A chart-compatible NCD model would be a new evaluation. See `docs/ML_PHASE4J_AI_SECURITY_VALIDATION.md`. Phase 7 evaluation: `docs/PHASE7_INTEGRATION_TESTING_EVALUATION.md`.
