# TEST DATA ONLY — multi-clinic companion synthetic dataset

These rows are synthetic development records for the five additional AfriCare demonstration clinics. They are not official Zimbabwean health data, not real patients, and not a confirmed outbreak.

This companion batch is separate from the six-month `SYN6M` dataset on `AFRI-DEMO-01`. Re-running this command must not delete or rewrite SYN6M rows, the Tendai DemoChart / Rudo DemoScore demonstration patients, or any surveillance alerts.

## Marker and confirmation

| Item | Value |
| --- | --- |
| Marker | `SYNMC` |
| Facility MRN prefix | `SYNMC-{02\|03\|04\|05\|06}-####` |
| Notes / address text | contain `TEST DATA ONLY SYNMC` |
| Confirmation | `CONFIRM_MULTI_CLINIC_SEED=AFRI-DEMO-MULTI` |
| Date range | 1 April 2026 – 30 September 2026 |

## Facilities and planned volumes

| Facility | District | Patients | Encounters | Cholera cases (eligible) | Typhoid cases (eligible) |
| --- | --- | ---: | ---: | ---: | ---: |
| `AFRI-DEMO-02` | Harare Central | 12 | 24 | 4 (3) | 5 (4) |
| `AFRI-DEMO-03` | Harare Central | 10 | 20 | 3 (3) | 4 (3) |
| `AFRI-DEMO-04` | Harare Central | 8 | 16 | 2 (2) | 3 (3) |
| `AFRI-DEMO-05` | Harare East Demonstration | 14 | 28 | 6 (5) | 7 (6) |
| `AFRI-DEMO-06` | Harare East Demonstration | 10 | 20 | 4 (3) | 5 (4) |
| **Total** | | **54** | **108** | **19 (16)** | **24 (20)** |

Related clinical children (diagnoses, vitals, laboratories, medications) are generated deterministically from the encounter list with intentional incompleteness for data-quality demos. No national IDs are stored. Names are fictional, varied, and offset from the SYN6M name slots.

## Insert or reset

The command refuses to run unless both of these are true:

- `CONFIRM_MULTI_CLINIC_SEED=AFRI-DEMO-MULTI`
- `DATABASE_URL` is the local development database named `africare` on `localhost` or `127.0.0.1`

```bash
CONFIRM_MULTI_CLINIC_SEED=AFRI-DEMO-MULTI npm run db:seed:multi-clinic
```

Run the ordinary development seed first so clinics `AFRI-DEMO-02`…`06` and development users exist.

## Cleanup scope on rerun

Deletes only:

1. Patients whose facility MRN starts with `SYNMC-` at companion facilities
2. Their encounters, vitals, diagnoses, medications, laboratory results, allergies, and risk rows
3. Surveillance cases at companion facilities whose notes contain `SYNMC` (or that point at those patients)

Does **not** delete or modify:

- `SYN6M` patients or clinical rows on `AFRI-DEMO-01`
- Demonstration patients (`DEMO-CHART-001`, `DEMO-SCORE-001`)
- Any `surveillance_alerts` rows (no alert evaluation is run by this command)
- Users, facilities, thresholds, or alert review statuses

## Geographical demonstration

After this batch is loaded:

- Overview facility filter can compare Demo Clinic (`SYN6M`) with companion clinics
- District filter can contrast **Harare Central** vs **Harare East Demonstration** using stored cases
- Eligible surveillance counts continue to exclude `DISCARDED` cases
- Existing cholera/typhoid thresholds are unchanged; this seed does not create or dismiss alerts

## Safeguards

- Separate confirmation variable from `CONFIRM_SYNTHETIC_SEED=AFRI-DEMO-01`
- Refuses production `NODE_ENV` and non-local databases
- Catalogue lives in `prisma/multi-clinic-plan.ts`; runner in `prisma/multi-clinic-run.ts`
