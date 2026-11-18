# AfriCare dissertation — filled Abstract, Chapter 4 and Chapter 5

**Source:** Verified from the AfriCare codebase and evaluation artefacts (Phases 0–7, multi-clinic companion dataset).  
**How to use:** Copy each section into your Word dissertation, replacing the corresponding `[INSERT …]` / placeholder text. Keep Chapters 1–3 as already written unless your supervisor asks for edits.  
**Mandatory disclaimer (keep in Abstract, Ch.4 and Ch.5):** Held-out scores are research-dataset evaluation only. They are **not** Zimbabwean clinical validation and **not** approval for operational clinical use.

**Evidence used**
- `docs/PHASE7_INTEGRATION_TESTING_EVALUATION.md`
- `docs/ML_PHASE4E_MODEL_EVALUATION.md`
- `docs/ARCHITECTURE.md`
- `docs/RESEARCH_OBJECTIVE_ALIGNMENT.md`
- `ml/reports/evaluation/*_test.json`
- Application modules: patient records, risk assessment, surveillance, dashboards, AI research / Prediction Lab

**Screenshot checklist (insert as Figures 4.1–4.n)**
1. Login / signed-in navigation (Overview · Medical records · AI research · Surveillance)
2. Overview dashboard with facility / district scope
3. Patient chart (encounters, vitals, diagnoses, medications, allergies, labs)
4. Risk assessment on an ordinary chart showing `RISK_MISSING_FEATURES` (no saved score)
5. AI Research — Prediction Lab (disease, model, Load sample, Run prediction)
6. AI Research — held-out comparison table
7. AI Research — confusion matrix for one model (e.g. LR-DIABETES-001)
8. Surveillance — cholera / typhoid cases and alert list (provisional signal wording visible)
9. Role contrast (optional): clinician vs public-health account

---

## ABSTRACT (replace the current abstract)

This project presents AfriCare, an AI-powered medical records management prototype designed for the Zimbabwean healthcare context. AfriCare combines electronic patient-record management with research-oriented decision-support for selected non-communicable diseases (NCDs) and provisional surveillance for cholera and typhoid.

The system is implemented as a Next.js web application with a PostgreSQL database (Prisma) and a separate FastAPI machine-learning service. Clinical records, role-based access control, facility scoping, cholera/typhoid surveillance rules, and dashboards run in the main application. Supervised inference for diabetes, hypertension and cardiovascular disease is performed only by the ML service, and only when a complete research feature vector is supplied. Ordinary clinic chart fields are not substituted for missing research features; incomplete requests return `RISK_MISSING_FEATURES` and do not write a clinical risk record.

Decision Tree and Logistic Regression baselines were trained on approved public research datasets (BRFSS-derived tables for diabetes and hypertension; UCI Cleveland for cardiovascular disease) and evaluated on fixed held-out partitions at a threshold of 0.50. On the held-out test sets, Logistic Regression was the further-development candidate for diabetes (accuracy 0.7138, ROC-AUC 0.8106) and hypertension (accuracy 0.7145, ROC-AUC 0.7875). For cardiovascular disease, Logistic Regression scored higher on primary metrics (accuracy 0.8689, ROC-AUC 0.9491) than the Decision Tree, but the held-out sample is small (n = 61), so the formal recommendation remains “no clear winner.” These figures are research-dataset performance only; they are not external validation on Zimbabwean patients and do not establish clinical effectiveness.

Software verification comprised unit, API, surveillance, dashboard and cross-module integration tests (198 Vitest tests passed in the Phase 7 evaluation snapshot), together with ML and FastAPI pytest suites and held-out metric reproducibility checks. Surveillance alerts are provisional signals requiring public-health review, not confirmed outbreaks. AfriCare is therefore demonstrated as an integrated software-engineering prototype with transparent research evaluation, not as a certified medical device or an approved national surveillance system.

**Keywords:** electronic medical records; machine learning; logistic regression; decision tree; non-communicable disease; disease surveillance; Zimbabwe; AfriCare.

---

## CHAPTER 4: RESULTS AND DISCUSSION

*(Replace the placeholder Chapter 4 body. Keep your chapter heading style consistent with Chapters 1–3.)*

### 4.0 Introduction

This chapter reports the results obtained from implementing and evaluating AfriCare. Results are organised into software implementation evidence, functional and integration testing, and machine-learning held-out evaluation for diabetes, hypertension and cardiovascular disease. Evidence is taken from the running application, automated tests, and saved Phase 4E evaluation reports that were recomputed for reproducibility in Phase 7. All machine-learning scores refer to research datasets; they are not presented as Zimbabwean clinical validation.

### 4.0.1 Methods used to obtain results

**Software results.** Functional behaviour was verified through Vitest suites covering authentication and facility scope, clinical-record APIs, risk-assessment safeguards, cholera/typhoid surveillance rules, dashboards and a Phase 7 cross-module integration path. Supporting checks included TypeScript typechecking, linting, Prisma schema validation, production build, ML pytest and FastAPI pytest (documented in `docs/PHASE7_INTEGRATION_TESTING_EVALUATION.md`).

**Machine-learning results.** Registered scikit-learn pipelines were scored on the Phase 4B held-out splits at a fixed threshold of 0.50 (untuned). Metrics comprised accuracy, precision, recall, specificity, F1, ROC-AUC, PR-AUC, Brier score and confusion matrices. Logistic Regression and Decision Tree used identical test rows per disease. Synthetic clinic data used for EMR/surveillance demonstration was labelled synthetic and was not used to invent model feature values.

### 4.0.2 Software implementation results

AfriCare was implemented as a single Next.js application backed by PostgreSQL, with a separate FastAPI service for NCD inference. Browser clients do not load model files and do not call the model service directly.

**Table 4.1: Implemented modules (verified)**

| Module | Key functions | Status |
|--------|---------------|--------|
| Authentication & sessions | Sign-in, signed-in navigation, session-protected routes | Implemented |
| RBAC & facility scope | Role permissions; facility / district isolation | Implemented |
| Patient management | Registration, search, facility-scoped access | Implemented |
| Encounters & vital signs | Visit recording; vitals on chart | Implemented |
| Diagnoses & medications | Structured clinical entries | Implemented |
| Allergies & laboratory results | Chart recording and viewing | Implemented |
| NCD risk assessment (clinical path) | Server-side request; refuses incomplete research vectors (`RISK_MISSING_FEATURES`); no invented chart substitution | Implemented (safeguard path) |
| AI Research / Prediction Lab | Disease & model selection; prepared research samples; live server-side inference demonstration (not saved to patient chart) | Implemented |
| Cholera & typhoid surveillance | Case recording; provisional threshold alerts; date/geography filters | Implemented (provisional rules) |
| Dashboards & reporting | Facility/district scoped counts; CSV export without patient surnames in export checks | Implemented |
| Audit / security controls | Permission denials (401/403/404) exercised in integration tests | Implemented (prototype level) |
| Multi-clinic synthetic demo data | Companion SYNMC dataset across demo facilities for Overview comparison | Implemented (synthetic only) |

*[INSERT FIGURES 4.1–4.n: screenshots from the checklist above.]*

### 4.0.3 Functional and integration test results

Phase 7 confirmed that Phases 0–6 still operate together on one synthetic path: patient and encounter creation; vital sign, diagnosis, medication, allergy and laboratory rows; clinical summary; a diabetes risk request that correctly stopped at `RISK_MISSING_FEATURES` with no assessment written; a cholera case recorded by a public-health role; dashboard totals and CSV export; cross-facility denial; and denied surveillance list access without permission.

**Table 4.2: Summary of software verification (Phase 7 snapshot)**

| Test ID | Area | Action / check | Expected | Actual | Result |
|---------|------|----------------|----------|--------|--------|
| T-SW-01 | Unit/API suite | `npm test` | All tests pass | 198/198 passed (23 files) | Pass |
| T-SW-02 | ML research suite | `pytest` in `ml/` | Tests pass | 52 passed | Pass |
| T-SW-03 | ML API suite | `pytest` in `services/ml-api/` | Tests pass | 19 passed | Pass |
| T-SW-04 | Build & types | lint, `tsc`, `prisma validate`, `build` | Succeed | Succeeded | Pass |
| T-SW-05 | Risk safeguard | Diabetes risk on ordinary chart | `RISK_MISSING_FEATURES`; no RiskAssessment row | Observed as expected | Pass |
| T-SW-06 | Facility isolation | User at other facility reads patient | 404 | 404 | Pass |
| T-SW-07 | Surveillance RBAC | User without `SURVEILLANCE_READ` lists cases | 403 | 403 | Pass |
| T-SW-08 | Dashboard export auth | Export without session | 401 | 401 | Pass |
| T-SW-09 | Held-out reproducibility | Reload pipelines; compare to `*_test.json` | Metrics & confusion matrices match | Matched | Pass |
| T-SW-10 | Surveillance wording | Alert presentation | Potential signal, not confirmed outbreak | Present in UI/docs | Pass |

Integration of FastAPI is exercised for complete research vectors through the Prediction Lab / research prediction path (server-only). The Phase 7 chart path intentionally stops before a model call when research features are missing. Live load testing and external penetration testing were out of scope.

### 4.0.4 Machine-learning evaluation results

Models evaluated (registry identifiers):

- `LR-DIABETES-001`, `DT-DIABETES-001` — BRFSS-derived diabetes indicators; held-out *n* = 45,895  
- `LR-HYPERTENSION-001`, `DT-HYPERTENSION-001` — BRFSS high-blood-pressure candidate table; held-out *n* = 45,895  
- `LR-CVD-001`, `DT-CVD-001` — UCI Cleveland; held-out *n* = 61  

Threshold: **0.50** (not optimised). Versions: logistic regression `0.1.0-phase4c-baseline`; decision trees `0.1.0-phase4d-baseline`.

**Table 4.3: Diabetes held-out test metrics (threshold 0.50)**

| Model | Accuracy | Precision | Recall | Specificity | F1 | ROC-AUC | PR-AUC | Brier |
|-------|----------|-----------|--------|-------------|----|---------|--------|-------|
| LR-DIABETES-001 | 0.7138 | 0.3177 | 0.7591 | 0.7056 | 0.4479 | 0.8106 | 0.4121 | 0.1846 |
| DT-DIABETES-001 | 0.6764 | 0.2920 | 0.7833 | 0.6571 | 0.4254 | 0.7920 | 0.3774 | 0.1932 |

**Table 4.4: Hypertension held-out test metrics (threshold 0.50)**

| Model | Accuracy | Precision | Recall | Specificity | F1 | ROC-AUC | PR-AUC | Brier |
|-------|----------|-----------|--------|-------------|----|---------|--------|-------|
| LR-HYPERTENSION-001 | 0.7145 | 0.6734 | 0.7217 | 0.7085 | 0.6967 | 0.7875 | 0.7367 | 0.1882 |
| DT-HYPERTENSION-001 | 0.6892 | 0.6357 | 0.7402 | 0.6468 | 0.6839 | 0.7651 | 0.7056 | 0.1970 |

**Table 4.5: Cardiovascular disease held-out test metrics (threshold 0.50)**

| Model | Accuracy | Precision | Recall | Specificity | F1 | ROC-AUC | PR-AUC | Brier |
|-------|----------|-----------|--------|-------------|----|---------|--------|-------|
| LR-CVD-001 | 0.8689 | 0.8125 | 0.9286 | 0.8182 | 0.8667 | 0.9491 | 0.9301 | 0.0924 |
| DT-CVD-001 | 0.7541 | 0.6970 | 0.8214 | 0.6970 | 0.7541 | 0.7516 | 0.6745 | 0.2264 |

**Candidate recommendations (research only)**

| Disease | Recommendation | Rationale (descriptive) |
|---------|-----------------|-------------------------|
| Diabetes | Logistic Regression — candidate for further development | Leads on ROC-AUC, PR-AUC, F1 and Brier (lower is better) with a non-trivial ROC-AUC gap |
| Hypertension | Logistic Regression — candidate for further development | Same pattern on primary discrimination/calibration metrics |
| Cardiovascular disease | No clear winner | LR leads on the reported metrics, but *n*_test ≈ 61 makes estimates unstable; do not over-interpret |

### 4.0.5 Confusion matrix analysis

Confusion matrices below are **saved held-out counts** at threshold 0.50 (not live Prediction Lab outputs).

**Table 4.6: LR-DIABETES-001 (test rows 45,895)**

|  | Predicted no | Predicted yes |
|--|--------------|---------------|
| Actual no | TN 27,431 | FP 11,445 |
| Actual yes | FN 1,691 | TP 5,328 |

**Table 4.7: DT-DIABETES-001**

|  | Predicted no | Predicted yes |
|--|--------------|---------------|
| Actual no | TN 25,544 | FP 13,332 |
| Actual yes | FN 1,521 | TP 5,498 |

**Table 4.8: LR-HYPERTENSION-001**

|  | Predicted no | Predicted yes |
|--|--------------|---------------|
| Actual no | TN 17,744 | FP 7,299 |
| Actual yes | FN 5,804 | TP 15,048 |

**Table 4.9: DT-HYPERTENSION-001**

|  | Predicted no | Predicted yes |
|--|--------------|---------------|
| Actual no | TN 16,197 | FP 8,846 |
| Actual yes | FN 5,418 | TP 15,434 |

**Table 4.10: LR-CVD-001 (test rows 61)**

|  | Predicted no | Predicted yes |
|--|--------------|---------------|
| Actual no | TN 27 | FP 6 |
| Actual yes | FN 2 | TP 26 |

**Table 4.11: DT-CVD-001**

|  | Predicted no | Predicted yes |
|--|--------------|---------------|
| Actual no | TN 23 | FP 10 |
| Actual yes | FN 5 | TP 23 |

Diabetes models show many false positives relative to true positives at the fixed 0.50 threshold, which helps explain the lower precision despite moderate ROC-AUC. Hypertension is more balanced. CVD matrices are too small for stable operational conclusions.

### 4.1 Discussion of results

**Software.** The prototype meets the engineering aim of integrating EMR functions, research NCD inference, and provisional cholera/typhoid surveillance under one authenticated, facility-scoped application. The deliberate refusal to score incomplete research vectors is a safety-oriented design choice: performance numbers from survey/Cleveland features must not be silently mapped onto incomplete Zimbabwean clinic charts.

**Model comparison.** For diabetes and hypertension, Logistic Regression outperformed Decision Tree on the majority of primary discrimination and calibration metrics used in this study. This is consistent with literature cautioning that complex ML is not automatically superior to logistic regression for clinical prediction tasks (Christodoulou et al., 2019 — already cited in your Chapter 2). CVD point estimates favour Logistic Regression, but the small Cleveland held-out sample forces an inconclusive formal recommendation.

**Surveillance.** Cholera and typhoid modules demonstrate temporal/geographical case handling and provisional alerts. Counts are facility-scoped recorded counts, not population rates. Thresholds in code are demonstration settings and are not official Zimbabwe outbreak criteria.

**Limitations affecting interpretation.** (1) Research datasets are not Zimbabwean clinical cohorts. (2) Research feature schemas differ from ordinary EMR fields. (3) Threshold 0.50 was not tuned. (4) No claim of medical-device certification or national surveillance approval. (5) Usability evaluation with clinicians/public-health officers was not conducted as a formal study within this report’s evidence base.

---

## CHAPTER 5: RECOMMENDATIONS AND CONCLUSIONS

### 5.0 Introduction

This chapter assesses realisation of the project aim and objectives against the verified implementation and evaluation evidence in Chapter 4, records challenges encountered, recommends future work, and concludes with a clear boundary between demonstrated technical results and claims that would require further validation.

### 5.1 Aims and objectives realisation

**Overall aim.** Develop an AI-powered medical records management system that integrates electronic records with NCD risk-prediction research components and communicable-disease surveillance support for the Zimbabwean healthcare context — **substantially achieved as a software prototype**, with explicit limits on clinical and epidemiological claims.

**Table 5.1: Objectives realisation**

| Chapter 1 objective | Evidence | Verified status | Conclusion |
|---------------------|----------|-----------------|------------|
| 1. Design an AI-powered EMR architecture integrating records, ML and surveillance | Next.js + PostgreSQL/Prisma + FastAPI; documented architecture | **Complete** | Architecture implemented and documented |
| 2. Preprocess selected healthcare datasets | Phase 4B manifests, leakage reports, stratified splits | **Complete** | Preparation artefacts available and presented on AI Research |
| 3. Develop and train DT and LR for diabetes, hypertension and CVD | Six registered pipelines in `model_registry.json` | **Complete** | Both algorithms trained per disease |
| 4. Compare DT and LR with appropriate metrics | Phase 4E tables; Phase 7 reproducibility | **Complete** (research datasets) | LR candidate for diabetes & hypertension; CVD inconclusive |
| 5. Develop cholera and typhoid surveillance for abnormal temporal/geographic patterns | Surveillance module; provisional rules; tests | **Complete** (prototype / provisional) | Signals require public-health review; not confirmed outbreaks |
| 6. Integrate models and surveillance through APIs | Server-side ML calls; Prediction Lab; surveillance in-app rules | **Complete** with boundary | Chart path blocks incomplete features; surveillance does not call ML |
| 7. Evaluate usefulness for Zimbabwean decision-support setting | Phase 7 software evaluation; honest limitations | **Partial** | Software verification done; **local clinical validation not performed** |

### 5.2 Challenges faced

The following challenges were encountered during development and evaluation:

1. **Dataset suitability.** Approved public datasets enabled reproducible modelling but do not represent Zimbabwean clinic populations, limiting generalisability.  
2. **Feature mismatch.** Research schemas (survey/Cleveland codes) are not identical to AfriCare chart fields; refusing silent substitution prevented false clinical scores but blocked routine chart scoring.  
3. **Class imbalance / threshold effects.** Diabetes models in particular show low precision at threshold 0.50 despite usable ROC-AUC, illustrating why accuracy alone is insufficient.  
4. **Small CVD test sample.** Unstable metric estimates forced a conservative “no clear winner” recommendation.  
5. **Integration boundary.** Keeping Next.js and FastAPI separate required strict contracts and server-only inference.  
6. **Security and privacy discipline.** Avoiding secrets in logs/screenshots and enforcing facility scope added complexity but was necessary for health data.  
7. **Scope versus time.** Combining EMR, six models, surveillance and evaluation constrained formal user studies and external security assessment.  
8. **Surveillance policy.** Provisional thresholds cannot be presented as official MoHCC outbreak criteria without public-health approval.

### 5.3 Recommendations for future work

1. Validate (or retrain) models on ethically approved datasets more representative of Zimbabwean care settings, where access permits.  
2. Train a separate deployment-candidate model using only fields AfriCare actually collects, with a new held-out evaluation.  
3. Study calibration and threshold selection beyond the fixed 0.50 cut-off before any use beyond research demonstration.  
4. Expand end-to-end operational tests (service failure modes, auditability under load) and independent security review.  
5. Seek public-health approval for surveillance thresholds and replace provisional demonstration settings accordingly.  
6. Conduct structured usability evaluation with clinicians and public-health users under appropriate ethics approval.  
7. Strengthen operational controls: backup/recovery, deployment hardening, periodic access reviews.  
8. Explore controlled interoperability with platforms such as DHIS2/OpenMRS where institutional agreements exist.  
9. Maintain model versioning, dataset provenance and reproducible evaluation reports as models evolve.  
10. Prioritise larger CVD evaluation cohorts before claiming algorithm superiority for heart-disease classification.

### 5.4 Conclusion

AfriCare demonstrates a working software-engineering solution that unifies electronic medical records, research-oriented NCD prediction, and provisional cholera/typhoid surveillance for a Zimbabwe-focused academic prototype. Decision Tree and Logistic Regression models were trained and compared on held-out research partitions: Logistic Regression is the further-development candidate for diabetes and hypertension, while cardiovascular disease remains inconclusive because of the small Cleveland test set. Automated testing and held-out reproducibility checks support the technical reliability of the prototype within its stated scope.

The project does **not** claim Zimbabwean clinical validation, medical-device certification, or approved outbreak detection. Performance metrics describe research-dataset behaviour; surveillance alerts are potential signals for investigation; ordinary charts are not silently scored with research features. Within those boundaries, the aim and most technical objectives were achieved, and the principal remaining gap for objective 7 is local clinical and epidemiological validation — the appropriate next step before any operational healthcare deployment.

---

## Optional short inserts for Chapter 3 (if still marked `[INSERT FIGURE…]`)

**Figure 3.1 — System architecture (caption)**  
AfriCare primary Next.js application (UI, API routes, business logic, surveillance rules, RBAC) connected to PostgreSQL via Prisma, with a separate FastAPI ML service used only for supervised NCD inference after complete research feature validation. *(Reproduce the ASCII/diagram from `docs/ARCHITECTURE.md` as a formal figure.)*

**Figure 3.2 — Use-case caption**  
Actors include facility clinicians/administrators (records, optional risk research read) and public-health roles (surveillance). Permissions are enforced server-side; facility scope restricts patient and dashboard visibility.

**Figure 3.3 — Risk prediction sequence (implemented research path)**  
Client → Next.js (auth + permission) → validate complete research vector → FastAPI `POST /ml/v1/predict` → probability returned to research UI. Incomplete clinical-chart path ends at `RISK_MISSING_FEATURES` with no database risk write.

**Figure 3.4 — Model development flow**  
Dataset provenance → Phase 4B preparation/split → Phase 4C/4D train LR/DT → Phase 4E held-out evaluation → Phase 4F registry → FastAPI serving → Next.js research/clinical orchestration.

---

## What you still do manually in Word

1. Paste Abstract, Chapter 4 and Chapter 5 over the placeholders.  
2. Insert the screenshots listed above and number them Figures 4.1+.  
3. Fill PIN / signature dates on the approval form.  
4. Personalise Acknowledgements if needed.  
5. Update the Contents page (Word: right-click TOC → Update Field).  
6. Keep bibliography; add any new sources only if you cite new material.
