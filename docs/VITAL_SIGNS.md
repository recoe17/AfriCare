# AfriCare Vital Signs (Phase 3C)

## Purpose

Vital signs are **immutable clinical observations** recorded at a point in time, always linked to an encounter and patient.

This phase does **not** diagnose conditions, calculate NCD risk, or call ML services.

## Model

Uses the Phase 1A `VitalSign` model **without schema changes**:

| Field | Unit / notes |
|-------|----------------|
| `systolicBp` / `diastolicBp` | mmHg |
| `heartRate` | bpm |
| `respiratoryRate` | breaths/min |
| `temperatureC` | °C |
| `oxygenSaturation` | % |
| `heightCm` | cm |
| `weightKg` | kg |
| `bmi` | **server-calculated only** |
| `recordedAt` | observation time |
| `createdAt` | row insertion time |
| `encounterId` | required |
| `patientId` | denormalised; must equal `Encounter.patientId` |

## BMI

```text
BMI = weightKg / (heightCm / 100)²
```

Rounded to 2 decimal places. Not calculated if height or weight is missing, zero, or negative. Client-supplied `bmi` is rejected (strict schema).

## Validation

**Hard rejection (400):** negative/impossible values, SpO₂ outside 0–100, incomplete BP pair, systolic ≤ diastolic, empty observation, malformed timestamps.

**Clinical warnings (non-blocking):** unusual adult ranges returned in `warnings[]` after successful create. No diagnosis language.

## Immutability

- No `PATCH` / `PUT` / `DELETE` vital endpoints
- No `VITAL_UPDATE` permission in the Phase 2 vocabulary
- Corrections → record a **new** observation

## Authorization

| Permission | Capability |
|------------|------------|
| `VITAL_READ` | List / view |
| `VITAL_CREATE` | Record observation |

Facility scoping via encounter facility + patient registered facility. IDOR-safe 404s.

## Encounter integrity

Before insert:

1. Encounter exists in authorised facilities
2. Encounter.patientId matches path patient (patient-scoped create)
3. `assertPatientMatchesParent` invariant
4. Patient active
5. Encounter not `CANCELLED`

## API

| Method | Path |
|--------|------|
| `POST` | `/api/v1/patients/[id]/vitals` |
| `GET` | `/api/v1/patients/[id]/vitals` |
| `GET` | `/api/v1/vitals/[id]` |
| `POST` | `/api/v1/encounters/[id]/vitals` |
| `GET` | `/api/v1/encounters/[id]/vitals` |

## Audit

- `vital.create`
- `vital.view`
- Authz denials via existing `authz.*` events

## UI

- `/patients/[id]` — vital history section
- `/encounters/[id]` — record + encounter vitals (BMI preview is client-only feedback)

## Known limitations

- Vitals require an encounter (schema constraint)
- No in-place correction workflow beyond new observation
- Clinical warnings are informational only
