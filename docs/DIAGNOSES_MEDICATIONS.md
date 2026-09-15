# AfriCare Diagnoses & Medications (Phase 3D)

## Purpose

Record **clinician-entered** diagnoses and medications as part of the clinical record.

These are **not** AI predictions, automatic inferences from vitals, or pharmacy inventory.

## Models (unchanged Phase 1A)

### Diagnosis

| Field | Notes |
|-------|--------|
| `diagnosisName` | Required clinical description |
| `diagnosisCode` | Optional free-text code (no ICD catalogue integration) |
| `diagnosisType` | `PROVISIONAL` \| `CONFIRMED` \| `DIFFERENTIAL` \| `HISTORY` |
| `diagnosedAt` | Date |
| `notes` | Optional |
| `encounterId` / `patientId` | Required; `patientId` must match encounter |
| `recordedById` | Creating clinician |
| `deletedAt` | Soft-delete reserved; Phase 3D does not hard-delete |

There is **no** diagnosis status enum in the schema.

### Medication

| Field | Notes |
|-------|--------|
| `medicationName` | Required |
| `dosage`, `frequency`, `route`, `durationText` | Optional free text |
| `startDate` / `endDate` | Optional dates |
| `status` | `ACTIVE` \| `COMPLETED` \| `STOPPED` \| `CANCELLED` |
| `notes` | Optional |
| `prescribedById` | Creating clinician |

## API

| Method | Path | Permission |
|--------|------|------------|
| `POST` | `/api/v1/encounters/[id]/diagnoses` | `DIAGNOSIS_CREATE` |
| `GET` | `/api/v1/encounters/[id]/diagnoses` | `DIAGNOSIS_READ` |
| `GET` | `/api/v1/patients/[id]/diagnoses` | `DIAGNOSIS_READ` |
| `GET` | `/api/v1/diagnoses/[id]` | `DIAGNOSIS_READ` |
| `POST` | `/api/v1/encounters/[id]/medications` | `MEDICATION_CREATE` |
| `GET` | `/api/v1/encounters/[id]/medications` | `MEDICATION_READ` |
| `GET` | `/api/v1/patients/[id]/medications` | `MEDICATION_READ` |
| `GET` | `/api/v1/medications/[id]` | `MEDICATION_READ` |
| `PATCH` | `/api/v1/medications/[id]` | `MEDICATION_CREATE` (status only) |

No hard-delete endpoints.

## Lifecycle rules

- Create allowed on non-`CANCELLED` encounters (including `COMPLETED` for late documentation).
- Cancelled encounters reject create (`409`).
- Diagnoses are create/read (historical content not rewritten).
- Medication name/dose fields are immutable after create; only **status** may change via PATCH.
- Terminal medication statuses cannot be reactivated to `ACTIVE`.

## Authorization & facility scoping

Same pattern as vitals: permission + `UserFacility` + encounter/patient facility membership. UUID alone → 404.

## Audit

- `diagnosis.create`, `diagnosis.view`
- `medication.create`, `medication.view`, `medication.status_update`

## UI

- `/encounters/[id]` — add/list diagnoses and medications (+ vitals)
- `/patients/[id]` — diagnosis and medication history sections

## Known limitations

- No ICD-10 catalogue / coding browser
- No drug interaction or contraindication engine
- No pharmacy stock / dispensing
- No diagnosis update API (record a new diagnosis if correction needed)
- No `DIAGNOSIS_UPDATE` / `MEDICATION_UPDATE` permissions in Phase 2 vocabulary
