# AfriCare Clinical Encounters (Phase 3B)

## Purpose

An **encounter** is a patient visit/interaction with a healthcare facility at a point in time. It is the parent clinical context for later modules (vitals, diagnoses, medications, labs, risk assessments).

Phase 3B implements encounter registration and lifecycle only. Vitals and other clinical children are **not** included.

## Existing data model

Uses the Phase 1A `Encounter` model **without schema changes**:

| Field | Role |
|-------|------|
| `patientId` | Required patient |
| `facilityId` | Facility where care occurred |
| `attendingUserId` | Attending clinician (defaults to creator) |
| `encounterType` | `OUTPATIENT` \| `INPATIENT` \| `EMERGENCY` \| `FOLLOW_UP` \| `OTHER` |
| `encounterAt` | Visit date/time |
| `chiefComplaint` | Visit reason |
| `clinicalNotes` | Optional notes |
| `status` | `SCHEDULED` \| `IN_PROGRESS` \| `COMPLETED` \| `CANCELLED` |
| `createdById` | Creating user |
| `deletedAt` | Reserved soft-delete; Phase 3B uses status lifecycle instead of hard delete |

## API endpoints

| Method | Path | Permission |
|--------|------|------------|
| `POST` | `/api/v1/patients/[id]/encounters` | `ENCOUNTER_CREATE` + facility access |
| `GET` | `/api/v1/patients/[id]/encounters` | `ENCOUNTER_READ` |
| `GET` | `/api/v1/encounters/[id]` | `ENCOUNTER_READ` |
| `PATCH` | `/api/v1/encounters/[id]` | `ENCOUNTER_UPDATE` |
| `POST` | `/api/v1/encounters/[id]/complete` | `ENCOUNTER_UPDATE` |
| `POST` | `/api/v1/encounters/[id]/cancel` | `ENCOUNTER_UPDATE` |

List supports `page`, `pageSize`, optional `status`, ordered **newest-first** by `encounterAt`.

## Authorization & facility scoping

Every operation requires:

1. Authenticated session
2. Encounter permission
3. `UserFacility` membership for the encounter/patient facility context
4. Patient accessible via authorised facilities (`registeredFacilityId`)

Knowing an encounter UUID does not bypass facility checks (IDOR-safe 404).

Primary facility membership does **not** grant access to other facilities.

## Lifecycle

```text
SCHEDULED ──┐
            ├──▶ COMPLETED  (immutable metadata)
IN_PROGRESS ┘
     │
     └──▶ CANCELLED  (immutable metadata)
```

- Create defaults to `IN_PROGRESS` (optional `SCHEDULED`).
- Open encounters may be updated (type, time, complaint, notes, attending).
- `COMPLETED` / `CANCELLED` encounters reject metadata updates (`409 ENCOUNTER_LOCKED`).
- No hard deletes.

## Audit events

- `encounter.create`
- `encounter.view`
- `encounter.update`
- `encounter.complete`
- `encounter.cancel`
- Denied authz attempts via existing `authz.*` audit actions

## UI routes

| Route | Purpose |
|-------|---------|
| `/patients/[id]` | Demographics + clinical record entry (encounters + summary/timeline in 3F) |
| `/patients/[id]/encounters/new` | Create encounter |
| `/encounters/[id]` | Encounter clinical workspace |

## Privacy

List responses omit unnecessary patient demographics. Detail returns a minimal patient brief (name/DOB/sex), not identifiers or contact data.

## Known limitations

- Attending user defaults to the creator; arbitrary cross-facility attending assignment is not fully modelled
- `deletedAt` is unused for cancellation (status `CANCELLED` is authoritative in Phase 3B)
- Clinical child modules and the unified patient/encounter workspace are documented in:
  - `docs/VITAL_SIGNS.md` (3C)
  - `docs/DIAGNOSES_MEDICATIONS.md` (3D)
  - `docs/ALLERGIES_LABORATORY.md` (3E)
  - `docs/CLINICAL_RECORD_INTEGRATION.md` (3F)
