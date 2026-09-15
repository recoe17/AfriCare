# Phase 4H — Next.js Risk Assessment Integration

**Status:** Complete  
**Clinical risk UI / explainability:** NONE (Phase 4I)  
**Surveillance actions:** NONE  
**Schema / migration:** NO

---

## Objective

Integrate the Phase 4G FastAPI ML service into Next.js so authorized clinicians can request **model-estimated disease-risk classifications** for an existing patient (optional encounter), then persist:

- `RiskAssessment`
- `RiskAssessmentDisease`
- `RiskPrediction`

## Architecture

```text
Browser
  ↓  session cookie
Next.js API (RBAC + facility scope + feature extraction)
  ↓  X-ML-Service-Token (server-only)
FastAPI POST /ml/v1/predict
  ↓
Phase 4F registry → SHA-256 verify → sklearn Pipeline
```

FastAPI never receives patient IDs or writes to PostgreSQL.

## Endpoints

| Method | Path | Permission |
|--------|------|------------|
| POST | `/api/v1/risk-assessments` | `RISK_ASSESSMENT_CREATE` |
| GET | `/api/v1/risk-assessments/[id]` | `RISK_ASSESSMENT_READ` |
| GET | `/api/v1/patients/[id]/risk-assessments` | `RISK_ASSESSMENT_READ` |

### Create request (minimum)

```json
{
  "patientId": "<uuid>",
  "encounterId": "<uuid|null>",
  "diseases": ["DIABETES"],
  "models": { "CARDIOVASCULAR_DISEASE": ["LR-CVD-001"] },
  "idempotencyKey": "<uuid optional>"
}
```

Forbidden from client: `features`, `threshold`, `probabilityScore`, `riskClassification`, artifact paths.

## Model selection

| Disease | Default | Notes |
|---------|---------|-------|
| Diabetes | `LR-DIABETES-001` | Phase 4E candidate |
| Hypertension | `LR-HYPERTENSION-001` | Phase 4E candidate |
| CVD | **none** | Explicit `models.CARDIOVASCULAR_DISEASE` required (`LR-CVD-001` and/or `DT-CVD-001`) |

## Feature extraction

Server builds the Phase 4B **research** feature vector from AfriCare data available at `assessedAt`:

- Age from `Patient.dateOfBirth` (BRFSS ordinal bucket for diabetes/hypertension; calendar years for CVD)
- BMI from latest in-time `VitalSign`
- Systolic / labs / diagnosis history as documented proxies where available

Features marked Phase 4B `NOT_AVAILABLE` / `NOT_APPROPRIATE` are **never invented**.

If any required research feature is missing:

```text
422 RISK_MISSING_FEATURES
```

FastAPI is **not** called. This is expected for full BRFSS/Cleveland research models until AfriCare collects those fields.

## Persistence

1. Authorize + resolve patient/encounter  
2. Extract features for every selected model  
3. Call FastAPI for every model; validate each response  
4. **Single Prisma transaction**: assessment + diseases + predictions  

Partial ML failure → no DB write.  
`RiskPrediction.modelName` stores the exact model ID (e.g. `LR-DIABETES-001`).  
Binary `risk_class` maps to Prisma `LOW` / `HIGH`.

## Idempotency

Optional `idempotencyKey` (UUID) stored in assessment notes as `[idempotency:…]`.  
Replay returns the existing completed assessment (200).

## Clinical boundary

Response includes:

> These results are model-estimated risk classifications and are not a confirmed medical diagnosis or substitute for clinical judgment.

No automatic diagnosis, medication, vital, lab, or surveillance writes.

## Tests

```bash
npm test -- tests/risk-assessment-phase4h.test.ts
```

ML/feature layers are injectable for integration tests; production path uses real EMR extraction + FastAPI client.

## Stop line

**PHASE 4H COMPLETE / PHASE 4I NOT STARTED**
