# AfriCare Allergies & Laboratory Results (Phase 3E)

## Purpose

Complete remaining core clinical-record data before Phase 3F integration:

1. **Patient-level allergies** — ongoing safety history (not encounter-bound)
2. **Encounter laboratory results** — structured observations (not a full LIS)

No AI interpretation, diagnosis inference, or surveillance.

## Models (unchanged Phase 1A)

### PatientAllergy

| Field | Notes |
|-------|--------|
| `allergen` | Required |
| `reaction` | Optional |
| `severity` | `MILD` \| `MODERATE` \| `SEVERE` \| `UNKNOWN` |
| `status` | `ACTIVE` \| `RESOLVED` \| `ENTERED_IN_ERROR` |
| `recordedAt` | Observation/entry time |
| `notes` | Optional |
| `patientId` | Required (patient-level) |

No allergy type/category enum exists — not invented in the UI.

### LaboratoryResult

| Field | Notes |
|-------|--------|
| `encounterId` / `patientId` | Required; patient must match encounter |
| `facilityId` | Optional; defaults to encounter facility |
| `testName` | Required |
| `testCode` | Optional |
| `numericValue` / `textualValue` | At least one required |
| `unit`, `referenceRange` | Optional |
| `abnormalFlag` | `NORMAL` \| `LOW` \| `HIGH` \| `CRITICAL` \| `UNKNOWN` |
| `resultedAt` | Required |

## Permissions

| Code | Use |
|------|-----|
| `ALLERGY_READ` | List/view |
| `ALLERGY_CREATE` | Record |
| `ALLERGY_UPDATE` | Status/reaction/severity/notes update |
| `LAB_RESULT_READ` | List/view |
| `LAB_RESULT_CREATE` | Record |

Allergy permissions were added to the Phase 2 RBAC vocabulary (seed data). **No Prisma clinical schema migration.**

## API

| Method | Path |
|--------|------|
| `POST/GET` | `/api/v1/patients/[id]/allergies` |
| `GET/PATCH` | `/api/v1/allergies/[id]` |
| `POST/GET` | `/api/v1/encounters/[id]/laboratory-results` |
| `GET` | `/api/v1/patients/[id]/laboratory-results` |
| `GET` | `/api/v1/laboratory-results/[id]` |

No hard-delete endpoints.

## Lifecycle

- Allergies: create; update status/details; allergen name is not rewritten via a destructive replace — status preserves history (`RESOLVED`, `ENTERED_IN_ERROR`). Entered-in-error cannot be restored.
- Labs: create/read only (immutable observations). Blocked on `CANCELLED` encounters.

## Audit

- `allergy.create`, `allergy.view`, `allergy.update`
- `laboratory_result.create`, `laboratory_result.view`

## UI

- `/patients/[id]` — allergies (active vs historical) + lab history; active allergies also surfaced in the Phase 3F clinical overview
- `/encounters/[id]` — add/list laboratory results

See `docs/CLINICAL_RECORD_INTEGRATION.md` for timeline and summary integration.

## Known limitations

- No allergy type taxonomy (not in schema)
- No LIS workflows (specimen tracking, analysers, QC)
- No automatic clinical interpretation of lab values
- Abnormal flags are clinician-entered, not auto-computed
