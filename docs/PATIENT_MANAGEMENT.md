# AfriCare Patient Management (Phase 3A)

## Scope

Phase 3A covers **patient registration and demographic management**. Phase 3B–3E add encounters, vitals, diagnoses/medications, allergies, and laboratory results. Phase 3F integrates these into the unified clinical record (`docs/CLINICAL_RECORD_INTEGRATION.md`).

Not included in Phase 3: AI, surveillance, dashboards.

## Registration flow

1. Authorised user opens `/patients/new`.
2. Selects a facility they belong to (`UserFacility`).
3. Submits demographics (+ optional national ID / other identifier).
4. Server enforces `PATIENT_CREATE` **and** facility access.
5. Server allocates a facility MRN and persists `Patient` + `PatientIdentifier` rows.
6. Audit event `patient.create` is written.

## MRN strategy

Format:

```text
{FACILITY_CODE}-{YYMMDD}-{RANDOM6}
```

Example: `AFRI-DEMO-01-260914-A3F91C`

Properties:

- Unique within a facility (PostgreSQL partial unique index on `FACILITY_MRN`)
- Not derived from national ID, phone, DOB, or surname
- Concurrency-safe via cryptographic random component + retry on collision
- Does **not** use `count + 1`

## Identifier handling

| Type | Rules |
|------|--------|
| `FACILITY_MRN` | Requires `facilityId`; unique per facility |
| `NATIONAL_ID` | System-wide unique |
| `OTHER` | Unique per `(patientId, type, value)` |

Constraint conflicts return HTTP **409** with a safe message (no raw Prisma errors).

## Search & list

`GET /api/v1/patients` supports:

- pagination (`page`, `pageSize`)
- search `q` (name / identifier value)
- `facilityId` filter (must be authorised)
- `status`: `active` | `inactive` | `all`

List responses include facility MRN but **not** national IDs.

Queries are always scoped to the caller’s authorised facilities.

## RBAC

| Permission | Capability |
|------------|------------|
| `PATIENT_READ` | List / view |
| `PATIENT_CREATE` | Register |
| `PATIENT_UPDATE` | Update demographics, deactivate, reactivate, add identifiers |

UI may hide buttons; **server checks are authoritative**.

## Deactivation

`DELETE /api/v1/patients/[id]` soft-deactivates (`isActive=false`, `deletedAt=now()`).

`POST /api/v1/patients/[id]/reactivate` restores the same record.

No hard deletes.

## Audit events

- `patient.create`
- `patient.view`
- `patient.update`
- `patient.deactivate`
- `patient.reactivate`
- `patient.identifier.create`

## Privacy

- Facility-scoped access only
- National IDs omitted from list endpoints
- No passwords/tokens in audit metadata
- Errors never expose stack traces or DB internals

## UI routes

- `/patients` — list / search
- `/patients/new` — registration
- `/patients/[id]` — demographic profile
