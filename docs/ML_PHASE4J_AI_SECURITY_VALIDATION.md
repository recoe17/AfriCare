# Phase 4J — AI Security, Testing & Validation

**Status:** Complete for the controls that can be closed without a new model or schema change.  
**Schema / migration:** NO  
**Phase 5:** Not started

## Audit scope

Reviewed the Phase 4H Next.js risk APIs, Phase 4I clinician UI, Phase 4F registry, Phase 4G FastAPI service, Prisma `RiskAssessment` / `RiskAssessmentDisease` / `RiskPrediction` models, and the Phase 4B feature-mapping rules.

Architecture remains:

```text
Browser → Next.js → FastAPI → scikit-learn
                    ↓
                 PostgreSQL
```

## Findings

Controls that already held:

- Session authentication and `RISK_ASSESSMENT_CREATE` / `RISK_ASSESSMENT_READ`. Permission denial is audited.
- Facility scope and generic not-found behaviour for patients, encounters, and assessments.
- FastAPI requires `X-ML-Service-Token` or a bearer token, compared in constant time. The token is read from the server environment and is not referenced by the clinician UI.
- Model IDs are allow-listed. Registry paths that escape the ML root are rejected. The browser cannot send a model file path.
- Create requests reject client features, probability, classification, and threshold.
- Inference runs for every selected model before one database transaction. A later failure does not leave a partial assessment.
- Audit events record action and outcome codes. They do not record feature vectors, names, or the service token.
- Stored predictions keep the model ID, algorithm, probability, classification, and threshold. Reading an assessment does not call FastAPI again.
- Phase 4E evaluation tests recompute held-out metrics from the saved pipelines and do not tune the 0.5 threshold. CVD still has a small held-out sample and no clear winner. Research-dataset scores are not clinical effectiveness in Zimbabwe.

Gaps fixed in this phase:

- An ML response could previously be accepted when `risk_class` did not match `risk_probability` and `threshold`, or when the algorithm did not match the model ID. Responses that include an artifact path are now rejected.
- `POST /api/v1/risk-assessments` had no application-level limit, so one session could drive repeated inference calls. Creates are now limited to 30 per user per minute in the current Node process. This is not a distributed limiter.
- Missing-feature errors no longer return internal feature-source traces to the browser. The clinician still sees the missing feature names.

No Prisma change was required.

## Feature compatibility

No disease has a safe mapping onto the full registered research schema. `RISK_MISSING_FEATURES` stays in place. Values are not invented.

| Disease | Usable when present in the chart | Blockers | Next step |
|---------|----------------------------------|----------|-----------|
| Diabetes | BMI, sex, age bucket, cholesterol lab, prior stroke or heart-disease diagnosis | Survey `HighBP`, smoking, diet, activity, alcohol, coverage, self-rated health, education, income, cholesterol-check history | New structured fields plus a newly evaluated model, or a separate model trained only on the deployment-candidate subset |
| Hypertension | Same as diabetes, plus a prior diabetes diagnosis as `Diabetes_binary` | `HighBP` is the target and must not be a feature; the same survey fields as diabetes are absent | Same as diabetes |
| Cardiovascular disease | Age, sex, systolic blood pressure, cholesterol lab, glucose lab as a fasting flag | Chest-pain code, resting ECG, exercise heart rate, exercise angina, ST depression, slope, vessel count, thallium code | Keep explicit `LR-CVD-001` / `DT-CVD-001` selection. Do not pick a winner. A chart-compatible model needs a new training and evaluation cycle |

`HighBP` is not derived from a blood-pressure reading. Exercise heart rate is not taken from a resting pulse. Those substitutions would change the meaning of the trained features.

## End-to-end behaviour

1. An authorized clinician requests an assessment from the patient record.
2. Next.js builds features only from data available at the assessment time.
3. If a required research feature is missing, FastAPI is not called and nothing is stored.
4. When a test supplies a complete vector, FastAPI's contract is validated and the assessment is stored in one transaction.
5. `GET /api/v1/risk-assessments/[id]` returns the saved result and does not call the model again.

A normal AfriCare chart still cannot complete step 3 for the registered models. That is the expected result of this phase, not a defect to hide.

## Outstanding risks

- Rate limiting is process-local.
- Logout does not revoke a stolen JWT before expiry.
- The registered models cannot run on ordinary charts until new data or a new evaluated model exists.
- CVD evaluation remains limited by a small test sample.
- Nothing in the research metrics validates the models for clinical use in Zimbabwe.

## Recommended next step

Do not retrain inside this phase. The defensible follow-up is a separately specified model whose inputs are only fields AfriCare actually collects, with a new held-out evaluation and the same clinical disclaimer. Phase 5 surveillance stays separate.
