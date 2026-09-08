# AfriCare RBAC (Phase 2)

## Models

```
User
  ↓ UserRole
Role
  ↓ RolePermission
Permission

User ↔ Facility (UserFacility, with optional isPrimary)
```

## Roles (seeded)

| Code | Purpose |
|------|---------|
| `SYSTEM_ADMIN` | System-level administration |
| `FACILITY_ADMIN` | Administration within assigned facilities |
| `CLINICIAN` | Clinical access |
| `NURSE` | Nursing / clinical support |
| `LAB_TECHNICIAN` | Laboratory permissions |
| `RECORDS_OFFICER` | Patient-record administration |
| `PUBLIC_HEALTH_OFFICER` | Surveillance / public-health permissions |

A user may hold multiple roles. Authorization must not hard-code role checks in React components for security decisions.

## Permissions

Granular codes such as `PATIENT_READ`, `ENCOUNTER_CREATE`, `ALLERGY_READ`, `LAB_RESULT_CREATE`, `SURVEILLANCE_READ`, `AUDIT_LOG_READ`, `AUTH_SESSION_READ`, etc.

Defined in `lib/auth/constants.ts`.

Phase 2 establishes the vocabulary and demonstrates enforcement. Clinical/AI/surveillance **features** are not implemented yet.

## Facility-scoped authorization

Possessing a permission is not enough to access another facility’s data.

Utilities (server-side):

- `requireAuthenticatedUser`
- `requireRole`
- `requirePermission`
- `requireFacilityAccess`
- `requirePermissionInFacility`

Primary facility is exposed on the authenticated user context for UX defaults. It does **not** grant access to facilities the user is not assigned to.

## Demo endpoint

`GET /api/v1/authz/check?permission=...&facilityId=...`

Used for automated RBAC tests in Phase 2.
