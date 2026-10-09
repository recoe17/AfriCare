# Phase 5 — Cholera and Typhoid Surveillance

**Status:** Complete  
**Schema / migration:** NO  
**Phase 6 dashboards:** complete — see `docs/PHASE6_DASHBOARDS_REPORTING.md`  
**ML / FastAPI:** Not used

## Architecture

Surveillance stays inside Next.js. It records cases and evaluates deterministic rules. It does not call FastAPI and it does not turn NCD risk predictions into surveillance cases.

```text
Authorized user
  → Next.js API (RBAC + facility/geography scope)
  → PostgreSQL SurveillanceCase / SurveillanceAlert
```

District and province on a case are copied from the reporting facility at record time. Later facility moves do not rewrite that snapshot.

## APIs

| Method | Path | Permission |
|--------|------|------------|
| POST | `/api/v1/surveillance/cases` | `SURVEILLANCE_CREATE` |
| GET | `/api/v1/surveillance/cases` | `SURVEILLANCE_READ` |
| GET / PATCH | `/api/v1/surveillance/cases/[id]` | read / create |
| POST | `/api/v1/surveillance/evaluations` | `SURVEILLANCE_CREATE` |
| GET | `/api/v1/surveillance/alerts` | `SURVEILLANCE_READ` |
| GET | `/api/v1/surveillance/alerts/[id]` | `SURVEILLANCE_READ` |
| POST | `/api/v1/surveillance/alerts/[id]/review` | `SURVEILLANCE_CREATE` |

The client cannot set district or province. An inaccessible facility, patient, case, or alert returns not found.

Pages: `/surveillance` and `/surveillance/alerts/[id]`.

## Rules

Settings live in `lib/surveillance/rules.ts`. They are **provisional demonstration values**, not official Zimbabwe outbreak thresholds. Public-health authority approval is required before operational use.

| Rule | Window | Threshold | Level |
|------|--------|-----------|-------|
| Cholera, district | 7 days ending on the evaluation date | 5 eligible cases | MODERATE |
| Cholera, province | 7 days | 15 | HIGH |
| Typhoid, district | 14 days | 5 | MODERATE |
| Typhoid, province | 14 days | 15 | HIGH |

Eligible cases are not deleted and are not classified `DISCARDED`. Closed cases remain in the historical count. A signal is created when the count is greater than or equal to the threshold.

Each signal is labelled:

> Potential surveillance signal requiring public-health review. This is not a confirmed outbreak.

## Alerts

An active or acknowledged alert with the same disease, area, rule, window, and threshold is reused. A repeat evaluation does not create a second active alert. Review actions are acknowledge, resolve, and dismiss. Case changes, alert generation, and reviews are audited without storing free-text notes.

## Limitations

- Thresholds are not approved for operational outbreak declaration.
- There is no population denominator or rate.
- Phase 6 reporting is documented in `docs/PHASE6_DASHBOARDS_REPORTING.md`. This phase does not declare outbreaks.
- The system does not diagnose cholera or typhoid and does not start treatment.
