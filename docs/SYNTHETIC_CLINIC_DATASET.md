# TEST DATA ONLY — six-month synthetic clinic dataset

These rows are synthetic development records for AfriCare Demo Clinic. They are not official Zimbabwean health data, not real patients, and not a confirmed outbreak.

The plan covers 1 April 2026 through 30 September 2026 at facility `AFRI-DEMO-01` (AfriCare Demo Clinic, Harare Central). It does not write to any other clinic. Additional demonstration clinics (`AFRI-DEMO-02` through `AFRI-DEMO-06`) are seeded separately for multi-facility demos; see [DEMO_FACILITIES.md](./DEMO_FACILITIES.md). Optional clinical volume on those clinics uses the separate `SYNMC` companion batch; see [MULTI_CLINIC_SYNTHETIC_DATASET.md](./MULTI_CLINIC_SYNTHETIC_DATASET.md).

## Insert or reset

The command refuses to run unless both of these are true:

- `CONFIRM_SYNTHETIC_SEED=AFRI-DEMO-01`
- `DATABASE_URL` is the local development database named `africare` on `localhost` or `127.0.0.1`

```bash
CONFIRM_SYNTHETIC_SEED=AFRI-DEMO-01 npm run db:seed:synthetic
```

Run the ordinary development seed first so the demo clinic and development users exist. This command does not change users, model files, surveillance thresholds, or records that lack the `SYN6M` marker.

Running it again deletes only the previous `SYN6M` patients, their clinical rows, their surveillance cases, and provisional alerts whose evaluation window falls entirely inside April–September 2026. The October demonstration chart, stored demonstration risk result, and demonstration alert are left in place.

## Markers

- Facility medical record numbers use the prefix `SYN6M-`. No national ID is stored.
- Clinical notes and surveillance notes include `TEST DATA ONLY SYN6M`.
- Two patients share the other-identifier value `SYN6M-DUPLICATE-CHECK` so the duplicate-identifier review has one intentional pair.
- Patient given names and surnames are fictional, drawn from a varied deterministic list of naming traditions found in Zimbabwe. They do not identify real people and are not tied to diagnosis, disease, or clinical outcome. Re-running the seed replaces previous `SYN6M` names with the current plan.

## Intentional omissions

These omissions are deliberate so the existing data-quality checks have rows to review:

- Some visits have no chief complaint (`encounter index % 13 === 0`).
- Some visits have no vital-sign row (`encounter index % 10 === 0`, then trimmed to 280 vital rows).
- Some visits have no diagnosis (`encounter index % 14 === 0`).
- Some vital-sign rows have no blood pressure (`encounter index % 17 === 0`).
- Some diagnoses have a name and no code (`encounter index % 9 === 0` on the first diagnosis).
- Some medicines have no dosage (`encounter index % 11 === 0`).

## Surveillance

Cholera and typhoid cases are inserted as synthetic suspected, probable, or discarded cases. Discarded cases remain stored and are excluded from eligible totals by the existing rule. Alerts are created only by `evaluateSurveillance` for each day in the range. Thresholds are unchanged. An alert is a provisional signal, not a confirmed outbreak.

## Charts

The Overview opens on 1 April 2026 through 30 September 2026. Ask AfriCare and data quality still open on the last 30 days. A chosen date range replaces the opening dates. Alerts are filtered by the date they were recorded, so the 19 October 2026 provisional alerts stay outside this window.
