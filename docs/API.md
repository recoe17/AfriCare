# AfriCare API Reference

Base conventions:

- Next.js application API: `/api/v1/...`
- ML service API: `/ml/v1/...`
- JSON responses
- Auth session via HttpOnly cookie `africare_session`

---

## Health

### `GET /api/v1/health`

Unauthenticated. Returns application health.

### `GET /ml/v1/health`

ML service health (separate FastAPI process). Unauthenticated liveness.

### `GET /ml/v1/ready`

ML service readiness — reports whether the Phase 4F model registry is accessible. Does not run inference or expose artifact paths.

### `POST /ml/v1/predict`

Authenticated ML inference (Phase 4G). Requires `X-ML-Service-Token` or `Authorization: Bearer <token>` matching `ML_API_SERVICE_TOKEN`.

Request body:

```json
{
  "model_id": "LR-DIABETES-001",
  "features": { "<feature>": 0 }
}
```

Returns `model_estimated_risk_classification` with `risk_probability`, `risk_class`, registry `threshold`, and model metadata. Not a clinical diagnosis.

See `docs/ML_PHASE4G_FASTAPI_SERVICE.md`.

---

## Authentication (Phase 2)

### `POST /api/v1/auth/login`
### `POST /api/v1/auth/logout`
### `GET /api/v1/auth/me`
### `GET /api/v1/authz/check`

## Patients (Phase 3A)

### `GET /api/v1/patients`
Paginated, facility-scoped list/search.

### `POST /api/v1/patients`
Register patient (requires `PATIENT_CREATE` + facility access). Auto-generates facility MRN.

### `GET /api/v1/patients/[id]`
Demographic profile (clinical sections loaded on the patient page via module APIs + clinical summary).

### `GET /api/v1/patients/[id]/clinical-summary`
Phase 3F permission-aware clinical overview + bounded timeline. Aggregates existing module list services; omits sections the caller cannot read. See `docs/CLINICAL_RECORD_INTEGRATION.md`.

### `PATCH /api/v1/patients/[id]`
Update demographics.

### `DELETE /api/v1/patients/[id]`
Soft-deactivate (`isActive=false`, sets `deletedAt`).

### `POST /api/v1/patients/[id]/reactivate`
Restore active patient.

### `POST /api/v1/patients/[id]/identifiers`
Add an identifier (`FACILITY_MRN` | `NATIONAL_ID` | `OTHER`).

### `GET /api/v1/facilities/mine`
Facilities the authenticated user may operate in.

See `docs/PATIENT_MANAGEMENT.md`.

---

## Encounters (Phase 3B)

### `POST /api/v1/patients/[id]/encounters`
Create encounter (`ENCOUNTER_CREATE` + facility access). Defaults status to `IN_PROGRESS`.

### `GET /api/v1/patients/[id]/encounters`
Paginated patient encounter list (newest-first). Optional `status` filter.

### `GET /api/v1/encounters/[id]`
Encounter detail (demographics brief + metadata only).

### `PATCH /api/v1/encounters/[id]`
Update open encounter metadata. Locked after complete/cancel.

### `POST /api/v1/encounters/[id]/complete`
Mark encounter `COMPLETED`.

### `POST /api/v1/encounters/[id]/cancel`
Mark encounter `CANCELLED`.

See `docs/ENCOUNTERS.md`.

---

## Vital signs (Phase 3C)

### `POST /api/v1/patients/[id]/vitals`
Record observation (`VITAL_CREATE`). Requires `encounterId`. BMI server-calculated.

### `GET /api/v1/patients/[id]/vitals`
Paginated patient vital history (newest-first). Optional `encounterId` filter.

### `GET /api/v1/vitals/[id]`
Single observation detail.

### `POST /api/v1/encounters/[id]/vitals`
Record observation for an encounter (patient inferred).

### `GET /api/v1/encounters/[id]/vitals`
Paginated vitals for one encounter.

No update/delete endpoints (immutable observations).

See `docs/VITAL_SIGNS.md`.

---

## Diagnoses & medications (Phase 3D)

### Diagnoses
- `POST /api/v1/encounters/[id]/diagnoses`
- `GET /api/v1/encounters/[id]/diagnoses`
- `GET /api/v1/patients/[id]/diagnoses`
- `GET /api/v1/diagnoses/[id]`

### Medications
- `POST /api/v1/encounters/[id]/medications`
- `GET /api/v1/encounters/[id]/medications`
- `GET /api/v1/patients/[id]/medications`
- `GET /api/v1/medications/[id]`
- `PATCH /api/v1/medications/[id]` — status only (`ACTIVE` \| `COMPLETED` \| `STOPPED` \| `CANCELLED`)

See `docs/DIAGNOSES_MEDICATIONS.md`.

---

## Allergies & laboratory results (Phase 3E)

### Allergies
- `POST /api/v1/patients/[id]/allergies`
- `GET /api/v1/patients/[id]/allergies`
- `GET /api/v1/allergies/[id]`
- `PATCH /api/v1/allergies/[id]` — status/reaction/severity/notes

### Laboratory results
- `POST /api/v1/encounters/[id]/laboratory-results`
- `GET /api/v1/encounters/[id]/laboratory-results`
- `GET /api/v1/patients/[id]/laboratory-results`
- `GET /api/v1/laboratory-results/[id]`

See `docs/ALLERGIES_LABORATORY.md`.

---

## Risk assessments (Phase 4H)

Model-estimated NCD risk classifications only — not diagnosis or treatment.

| Method | Path | Permission |
|--------|------|------------|
| POST | `/api/v1/risk-assessments` | `RISK_ASSESSMENT_CREATE` |
| GET | `/api/v1/risk-assessments/[id]` | `RISK_ASSESSMENT_READ` |
| GET | `/api/v1/patients/[id]/risk-assessments` | `RISK_ASSESSMENT_READ` |

Create body (minimum): `patientId`, `diseases` (1–3 of `DIABETES` \| `HYPERTENSION` \| `CARDIOVASCULAR_DISEASE`), optional `encounterId`, optional `models` (required for CVD), optional `idempotencyKey`.

Server derives features, calls FastAPI `POST /ml/v1/predict`, then persists `RiskAssessment` / `RiskAssessmentDisease` / `RiskPrediction` in one transaction.

See `docs/ML_PHASE4H_NEXTJS_INTEGRATION.md`.

---

## Dashboards (Phase 6)

| Method | Path | Access |
|--------|------|--------|
| GET | `/api/v1/dashboard` | Authenticated; each section requires its read permission |
| GET | `/api/v1/dashboard/export` | Same; aggregate CSV only |

See `docs/PHASE6_DASHBOARDS_REPORTING.md`.

Phase 7 evaluation of the existing APIs: `docs/PHASE7_INTEGRATION_TESTING_EVALUATION.md`.

Surveillance APIs (Phase 5): `docs/PHASE5_CHOLERA_TYPHOID_SURVEILLANCE.md`.

ML research foundation (Phase 4A): `docs/ML_DATA_FOUNDATION.md`  
ML FastAPI service (Phase 4G): `docs/ML_PHASE4G_FASTAPI_SERVICE.md`  
Next.js risk integration (Phase 4H): `docs/ML_PHASE4H_NEXTJS_INTEGRATION.md`  
Clinical risk UI (Phase 4I): `docs/ML_PHASE4I_CLINICAL_UI_EXPLAINABILITY.md`  
AI security validation (Phase 4J): `docs/ML_PHASE4J_AI_SECURITY_VALIDATION.md`  
Clinical-record integration (Phase 3F): `docs/CLINICAL_RECORD_INTEGRATION.md`
