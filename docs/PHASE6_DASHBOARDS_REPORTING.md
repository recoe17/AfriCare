# Phase 6 — Dashboards and Reporting

**Status:** Complete  
**Phase 7:** complete as an evaluation — see `docs/PHASE7_INTEGRATION_TESTING_EVALUATION.md`

Dashboards read persisted records through Next.js services. They do not call the ML service, create surveillance cases, or declare outbreaks.

## Roles and sections

Sections are included only when the session permission allows that data. A missing section is omitted. It is not shown as zero.

| Section | Who sees it | Permission gate for each metric |
|---------|-------------|-------------------------------|
| Executive | `SYSTEM_ADMIN` or `FACILITY_MANAGE` | `PATIENT_READ`, `ENCOUNTER_READ`, `DIAGNOSIS_READ`, `LAB_RESULT_READ`, `SURVEILLANCE_READ` |
| Clinical | Clinical readers | `ENCOUNTER_READ`, `VITAL_READ`, `DIAGNOSIS_READ`, `LAB_RESULT_READ` |
| NCD risk | Risk readers | `RISK_ASSESSMENT_READ` |
| Surveillance | Surveillance readers | `SURVEILLANCE_READ` |

There is no system-wide data grant. `scope.systemWide` is always false, including for a system administrator. Counts use the user's assigned facilities. A facility, district, or province outside that set returns 404.

## Data sources and definitions

Reporting dates are UTC calendar days, inclusive. The default period is the last 30 days. A range longer than 366 days is rejected. Timestamp fields use the start of `from` through the end of `to`. Date-only fields (`diagnosedAt`, `reportDate`) use the calendar dates.

| Metric | Calculation |
|--------|-------------|
| Registered patients (total) | Non-deleted patients whose `registeredFacilityId` is in scope. Not limited to the period. |
| Patients registered in period | Same, with `createdAt` inside the period. |
| Encounters | Non-deleted encounters at an in-scope facility with `encounterAt` in the period. |
| Facility activity | Encounter counts grouped by facility. One encounter counts once. |
| Vital-sign records | Vital rows whose encounter is in scope. |
| Diagnoses | Non-deleted diagnoses whose encounter is in scope and `diagnosedAt` is in the period. |
| Laboratory results | Non-deleted results whose encounter is in scope. |
| NCD assessments | Assessments for in-scope patients, counted once. Disease and model rows come from stored `RiskAssessmentDisease` and `RiskPrediction` records. |
| Surveillance cases | Non-deleted cases at an in-scope facility. Eligible counts exclude `DISCARDED`. Recorded counts include discarded rows. |
| Alerts | Alerts whose district or province is in the assigned geography, grouped by status. |
| Trends | Eligible cases summed by UTC month and disease. |

A zero means no matching stored row in that period. It is not a negative clinical result. Surveillance figures are raw counts, not population rates. Alerts remain potential surveillance signals requiring public-health review.

Recent encounter rows show type, status, date, and facility. They do not include patient names, complaints, or notes. The CSV export contains aggregate counts only.

NCD panels state that registered research models cannot score an ordinary chart when required features are missing, and that stored results are not clinically validated for practice in Zimbabwe.

## APIs

| Method | Path | Auth |
|--------|------|------|
| GET | `/api/v1/dashboard` | Signed-in user; sections follow permissions |
| GET | `/api/v1/dashboard/export` | Same; `text/csv` attachment |

Query parameters: `from`, `to`, `facilityId`, `districtId`, `provinceId`, `disease` (`CHOLERA` or `TYPHOID`), `alertStatus`. Filters are applied on the server. Responses use `Cache-Control: no-store` because clinical totals change and are scoped per user.

Reads and exports write audit actions `dashboard.read` and `dashboard.export` with the period and section names, not patient details.

## Performance

Totals use `count` and `groupBy`. Recent lists are limited to eight rows. The service does not load full patient histories. No schema change and no migration were required.

## Tests

`tests/dashboard-phase6.test.ts` covers scope rejection, discarded-case exclusion, one-patient versus two-encounter counting, facility and district isolation, empty periods, permission omission, export without names, unauthorized access, and audit.

## Limitations

Dashboards do not compute population rates. Thresholds remain the provisional Phase 5 settings and still need public-health approval before operational use. Ordinary charts still cannot be scored by the registered NCD models. Phase 7 is not started.
