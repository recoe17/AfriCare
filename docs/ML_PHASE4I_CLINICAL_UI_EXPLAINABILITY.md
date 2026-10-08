# Phase 4I — Clinical UI & Explainability

**Status:** Complete  
**Schema / migration:** NO  
**Phase 4J:** Not started

## Workflow

On the patient clinical record (`/patients/[id]#risk-assessment`), an authorized clinician can:

1. Select 1–3 diseases: Diabetes, Hypertension, Cardiovascular Disease.
2. Optionally link an existing non-cancelled encounter.
3. Request a risk assessment.
4. Read the completed result and prior assessments.

Individual history opens at `/patients/[id]/risk-assessments/[assessmentId]`. That page loads `GET /api/v1/risk-assessments/[id]` and does not call the create endpoint, so inference is not rerun.

## API integration

The browser calls only Next.js:

| Action | Method | Path |
|--------|--------|------|
| Create | POST | `/api/v1/risk-assessments` |
| History | GET | `/api/v1/patients/[id]/risk-assessments` |
| Open one | GET | `/api/v1/risk-assessments/[id]` |

The create body contains only `patientId`, optional `encounterId`, `diseases`, `models` when CVD is selected, and `idempotencyKey`.

The client does not send features, probability, classification, threshold, or model paths. FastAPI and `X-ML-Service-Token` stay on the server.

## Model selection

| Disease | UI behaviour |
|---------|----------------|
| Diabetes | Shows default Logistic Regression `LR-DIABETES-001`. Model ID is omitted so Phase 4H applies that default. |
| Hypertension | Shows default Logistic Regression `LR-HYPERTENSION-001`. Model ID is omitted so Phase 4H applies that default. |
| Cardiovascular disease | No default. The clinician must choose `LR-CVD-001`, `DT-CVD-001`, or both. |

Results show the human-readable algorithm and the exact model ID returned by Phase 4H.

## Results and explainability

Each prediction shows disease, algorithm, model ID, probability (percentage and underlying score), classification as returned (`LOW`, `MODERATE`, `HIGH`, `UNKNOWN`), and timestamps. Classification is written in words, not by colour alone.

The screen states:

> These results are model-estimated risk classifications and are not a confirmed medical diagnosis or a substitute for clinical judgment.

Explainability is limited to the model identity, the estimated probability and classification, and known limitations:

- no feature-importance charts or causal explanation
- research models are not clinically validated for Zimbabwe
- no automatic diagnosis, medication, order, or surveillance case

CVD results note that both candidates remain available and there is no established default.

Feature vectors, model file paths, and the ML service token are not shown.

## Security

The page shows the form only when the session includes `RISK_ASSESSMENT_CREATE`, and history only when it includes `RISK_ASSESSMENT_READ`. The server still enforces authentication, RBAC, facility scope, patient and encounter checks, feature construction, response validation, persistence, and audit. An inaccessible assessment redirects back to the patient record.

A failed request receives a new idempotency key. A double submit while the first request is in flight reuses the same key, and the button stays disabled until the request finishes.

## Errors

| Condition | Clinician message |
|-----------|-------------------|
| 401 | Session ended |
| 403 | Permission denied |
| 404 | Record not found |
| 409 | Conflicting request |
| 422 `RISK_MISSING_FEATURES` | Required clinical information is missing; values are not invented |
| 503 / model unavailable | Service unavailable; nothing saved |

Internal stack traces and FastAPI details are not displayed.

## Non-goals

- Phase 4J security validation programme
- Phase 5 surveillance
- New Prisma models or migrations
- Changing FastAPI or the model registry
- Automatic clinical or surveillance actions
- Invented explainability methods

## Tests

```bash
npm test -- tests/risk-assessment-phase4i.test.ts
```
