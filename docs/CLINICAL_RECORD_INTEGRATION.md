# Clinical Record Integration (Phase 3F)

## Purpose

Phase 3F integrates Phases 3A–3E into one coherent, secure, performant **patient clinical-record experience**. It does **not** add new clinical domain modules, AI/ML, surveillance, or dashboards.

## Architecture

```text
PATIENT
│
├── Demographics
├── Identifiers
├── Allergies (patient-level)
│
└── ENCOUNTERS
      ├── Vital Signs
      ├── Diagnoses
      ├── Medications
      └── Laboratory Results
```

Layers remain unchanged:

```text
UI / App Router pages
  → API routes (/api/v1/...)
    → services (authorization + business rules + audit)
      → repositories (Prisma queries)
        → PostgreSQL
```

## Patient clinical record (`/patients/[id]`)

Central entry point. Provides:

1. **Clinical overview** — counts and recent authorised records via `GET /api/v1/patients/[id]/clinical-summary`
2. **Active allergies banner** — only explicit `PatientAllergy` rows with status `ACTIVE`
3. **Unified clinical timeline** — chronological events from authorised modules (bounded)
4. **Section navigation** — jump links to demographics, identifiers, allergies, encounters, vitals, diagnoses, medications, laboratory
5. **Paginated module sections** — existing list APIs (no client-side slicing of unbounded history)

## Encounter workspace (`/encounters/[id]`)

Encounter-centric clinical workspace:

- Encounter information
- Vital signs / diagnoses / medications / laboratory sections (existing APIs)
- **View patient** navigation
- Jump nav across encounter clinical sections

## Unified timeline

Implemented as part of the clinical-summary response.

- Events keep their **actual** recorded timestamps (`encounterAt`, `recordedAt`, `diagnosedAt`, `startDate`/`createdAt`, `resultedAt`)
- Separate clinical records are **not** merged into a fake single event
- Each module is included only if the caller has that module’s read permission
- Aggregation uses bounded `page`/`pageSize` queries in parallel (`Promise.all`), then sorts and caps timeline length (30)

## Clinical summary API

### `GET /api/v1/patients/[id]/clinical-summary`

Requires authentication and `PATIENT_READ` (via `getPatientById` facility scope).

Aggregates **existing** list services:

| Section | Permission | Source service |
|---------|------------|----------------|
| Patient header | `PATIENT_READ` | `getPatientById` |
| Encounters | `ENCOUNTER_READ` | `listPatientEncounters` |
| Vitals | `VITAL_READ` | `listPatientVitals` |
| Diagnoses | `DIAGNOSIS_READ` | `listPatientDiagnoses` |
| Medications | `MEDICATION_READ` | `listPatientMedications` |
| Active allergies | `ALLERGY_READ` | `listPatientAllergies` (`status=ACTIVE`) |
| Laboratory | `LAB_RESULT_READ` | `listPatientLaboratoryResults` |

Missing permissions omit that section (`null`) — they do not fail the whole summary.

Module APIs from 3A–3E remain independently usable. No breaking renames.

## Authorization & facility scope

Unchanged chain:

```text
User → Permission → UserFacility → Patient/Encounter facility → Clinical child
```

- API remains the security boundary
- Timeline/summary never bypasses per-module permissions
- Facility B users cannot read Facility A patients or child records by UUID (IDOR → 403/404)

## Audit

Append-only `AuditLog` unchanged. Summary loads may emit `patient.view` (via `getPatientById`). Create/view events for clinical children remain in their module services.

## Clinical history preservation

No destructive deletion introduced:

- Encounters: soft lifecycle (complete/cancel), no hard delete
- Vitals / labs: immutable create/read
- Diagnoses: historical rows preserved
- Medications: status updates only; dose fields preserved
- Allergies: status-based history (`ACTIVE` / `RESOLVED` / `ENTERED_IN_ERROR`)

## Performance considerations

- Bounded summary queries (`pageSize` 5 for recent lists; allergies up to 20 active)
- Parallel module fetches (not sequential N+1 across modules)
- Timeline built from those bounded result sets only
- Existing list endpoints remain paginated
- Prefer `select`/`take`/`skip` already used by repositories; **no new indexes** in 3F

Known cost: each underlying list service still resolves the patient for facility checks (existing pattern). Acceptable for summary limits; not rewritten into a single giant include.

## Privacy

- Patient list still omits national ID (Phase 3A)
- Summary patient header exposes demographics + facility, not national ID
- No password hashes, no raw Prisma objects, no stack traces in API errors
- Abnormal flags and values shown as recorded — no disease labeling from aggregates

## Security considerations

- Session cookie auth reused
- RBAC permission codes reused
- Facility isolation enforced in every aggregated subsection
- Frontend hides unavailable actions; API enforces access

## Known limitations

1. Timeline uses date-only fields for diagnosis (`diagnosedAt`) and optional medication `startDate` (normalized to midnight UTC when date-only) — not invented times, but less precise than datetime fields.
2. Clinical summary does not replace module detail pages.
3. No ML, risk scores, surveillance, dashboards, pharmacy, billing, or appointments (Phase 4+).

## Related docs

- `docs/PATIENT_MANAGEMENT.md`
- `docs/ENCOUNTERS.md`
- `docs/VITAL_SIGNS.md`
- `docs/DIAGNOSES_MEDICATIONS.md`
- `docs/ALLERGIES_LABORATORY.md`
- `docs/API.md`
