# Phase 7 — Integration, Testing and Evaluation

**Status:** Complete as an evaluation of the existing system  
**Production readiness:** Not claimed  
**Zimbabwean clinical validation:** Not claimed  
**Schema change:** None

## 1. Objectives and scope

Phase 7 checks that Phases 0–6 still work together. It does not add clinical features, retrain models, change thresholds, or change the database schema.

The check covers authentication and facility scope, the clinical record, NCD risk requests, cholera and typhoid surveillance, and dashboard totals. Held-out model metrics were recomputed from the registered artefacts and compared with the saved Phase 4E reports.

## 2. Architecture and workflows

The browser talks only to Next.js. Next.js enforces the session, permissions, and facility scope, then reads and writes PostgreSQL through Prisma. Risk scoring, when the research features are complete, is a server-to-server call to FastAPI. FastAPI does not use the clinical database. Surveillance rules run in Next.js and do not call the model service.

Workflows exercised in this phase:

- Patient registration, encounter, vital sign, diagnosis, medication, allergy, and laboratory result on one synthetic chart.
- Clinical summary retrieval for that chart.
- A diabetes risk request on the same chart, which stops at `RISK_MISSING_FEATURES` and writes no assessment.
- A cholera surveillance case linked to that patient, recorded by a public-health role.
- Dashboard totals and CSV export for the same date, with a second facility rejected.
- A user assigned to another facility cannot read the patient. A user without surveillance permission cannot list cases.

## 3. Environment and method

- Application tests: `npm test` (Vitest). Database tests run when `DATABASE_URL` points at localhost.
- Typecheck: `npx tsc --noEmit`
- Lint: `npm run lint`
- Production build: `npm run build`
- Schema: `npx prisma validate`
- ML: `ml/.venv/bin/pytest -q` from `ml/`
- FastAPI: `services/ml-api/.venv/bin/pytest -q` from `services/ml-api`

Synthetic fixtures use Phase 7 names and are removed after the integration test. No invented feature values were sent to a model to force a risk score.

## 4. Integration and security findings

The cross-module test created one synthetic patient and one encounter, then one vital-sign row, one diagnosis, one medication, one allergy, and one laboratory result. The clinical summary included the diagnosis text.

The diabetes risk request returned 422 `RISK_MISSING_FEATURES`. The assessment table stayed empty for that patient. Ordinary chart fields are still not a safe substitute for the research feature schema.

A user at the other facility received 404 for the patient. A user without `SURVEILLANCE_READ` received 403 for the case list. Dashboard export without a session returned 401. A facility filter outside the clinician’s assignment returned 404. The CSV did not contain the patient surname.

Dashboard counts for 2026-06-15 matched the rows just written: one encounter, one vital-sign record, one diagnosis, one laboratory result, and zero stored risk assessments. The surveillance officer’s dashboard showed one eligible cholera case and no clinical section. The signal text still says the alert is not a confirmed outbreak.

These controls were already present. This phase confirmed them on one path that crosses the modules. It is not a penetration test.

## 5. Test results

Commands were run on 10 October 2026 in this workspace.

| Command | Result |
|---------|--------|
| `npm test` | 198/198 passed (23 files), including Phase 3, 4H–4J, 5, 6, and the Phase 7 integration test |
| `ml/.venv/bin/pytest -q` | 52 passed, 2 existing scikit-learn `OptimizeWarning` notices |
| `services/ml-api/.venv/bin/pytest -q` | 19 passed |
| `npm run lint` | Passed |
| `npm run build` | Passed |
| `npx prisma validate` | Schema valid |
| `npx tsc --noEmit` | Passed, including the two previously reported test errors |

The two strict TypeScript errors reported before this phase were genuine type errors in tests, not product defects. Both are fixed without changing `tsconfig` or the assertions’ meaning. A duplicate-national-ID test still prints a Prisma unique-constraint error and then passes; that log is the expected rejection path.

## 6. AI evaluation and reproducibility

Phase 4E reports were not rewritten. `ml/tests/test_phase7_heldout_reproducibility.py` reloads each registered pipeline, scores the existing Phase 4B held-out split at threshold 0.50, and compares accuracy, precision, recall, specificity, F1, ROC-AUC, PR-AUC, Brier score, and the confusion matrix with `ml/reports/evaluation/*_test.json`. Model files were not modified. Bootstrap intervals were not recomputed in this check; they remain in the saved reports.

Datasets:

- Diabetes and hypertension: BRFSS 2015-derived U.S. survey tables, 45,895 held-out rows.
- Cardiovascular disease: UCI Cleveland, 61 held-out rows.

Rounded held-out point metrics (threshold 0.50). The reproducibility test matched the unrounded saved values.

| Model | Accuracy | Precision | Recall | Specificity | F1 | ROC-AUC | PR-AUC | Brier |
|-------|----------|-----------|--------|-------------|----|---------|--------|-------|
| LR-DIABETES-001 | 0.7138 | 0.3177 | 0.7591 | 0.7056 | 0.4479 | 0.8106 | 0.4121 | 0.1846 |
| DT-DIABETES-001 | 0.6764 | 0.2920 | 0.7833 | 0.6571 | 0.4254 | 0.7920 | 0.3774 | 0.1932 |
| LR-HYPERTENSION-001 | 0.7145 | 0.6734 | 0.7217 | 0.7085 | 0.6967 | 0.7875 | 0.7367 | 0.1882 |
| DT-HYPERTENSION-001 | 0.6892 | 0.6357 | 0.7402 | 0.6468 | 0.6839 | 0.7651 | 0.7056 | 0.1970 |
| LR-CVD-001 | 0.8689 | 0.8125 | 0.9286 | 0.8182 | 0.8667 | 0.9491 | 0.9301 | 0.0924 |
| DT-CVD-001 | 0.7541 | 0.6970 | 0.8214 | 0.6970 | 0.7541 | 0.7516 | 0.6745 | 0.2264 |

Versions remain `0.1.0-phase4c-baseline` for logistic regression and `0.1.0-phase4d-baseline` for decision trees. Diabetes and hypertension logistic regression are research candidates only. Cardiovascular disease remains “no clear winner” because the test set has 61 rows. None of these figures is Zimbabwean clinical validation.

AfriCare still cannot complete the research feature vector from an ordinary chart. Missing inputs stay `RISK_MISSING_FEATURES`. No values are invented to obtain a score.

## 7. Surveillance and dashboards

Phase 5 tests still cover the inclusive window, the threshold boundary at 5, discarded-case exclusion, and duplicate active alerts. Phase 6 tests still cover facility and district isolation, one patient with two encounters, alert status counts, and CSV content. The Phase 7 path confirmed that a case recorded through the API appears as an eligible cholera count for the officer and does not appear as a clinical metric for that role.

Counts are raw recorded counts, not population rates. Provisional thresholds in `lib/surveillance/rules.ts` are not official Zimbabwe outbreak criteria. Public-health approval is required before operational use.

## 8. Defects and fixes

| Item | Finding | Change |
|------|---------|--------|
| `tests/encounter-api-phase3b.test.ts` | `noUncheckedIndexedAccess` rejected an indexed encounter comparison. The list-order assertion was valid. | Compare two defined rows. |
| `tests/risk-assessment-phase4h.test.ts` | `exactOptionalPropertyTypes` rejected `value: number \| undefined` on a feature trace. The fixture values were defined. | Build traces from `Object.entries`. |
| Product defects found in the cross-module path | None that failed the new test. | No schema or architecture change. |

## 9. Limitations and deployment risks

- The system is a capstone application, not a certified medical device and not an approved public-health surveillance system.
- Research models were trained on U.S. survey data and a small Cleveland heart-disease sample. They are not validated for clinical practice in Zimbabwe.
- Ordinary records cannot be scored until a model is trained on fields AfriCare actually collects.
- Surveillance thresholds are provisional demonstration settings.
- Dashboard figures are facility-scoped counts, not rates.
- Session rate limiting for risk creation is process-local. Audit failure is logged and does not roll back the clinical write, by existing design.
- This evaluation did not include an external security assessment, a load test, or a live FastAPI call from the Next.js server during the integration test. The missing-feature path correctly stops before that call.

## 10. Recommendations

1. Keep the registered models and the 0.50 threshold unchanged until a new, documented experiment.
2. Train and evaluate a separate model on collected AfriCare fields before offering a score on a normal chart.
3. Obtain public-health approval, or replace the provisional thresholds, before using surveillance signals operationally.
4. Do not present dashboard counts as population rates or alerts as confirmed outbreaks.
5. Treat deployment beyond a supervised demonstration as future work: operational hosting, backups, secret rotation, and a human review process for any clinical or surveillance output.
