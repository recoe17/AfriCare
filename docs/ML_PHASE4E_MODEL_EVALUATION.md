# Phase 4E — Model Evaluation & Comparison

**Status:** Complete (held-out test evaluation)  
**Models retrained:** NO  
**Threshold optimized:** NO (fixed at 0.50)  
**FastAPI / Next.js / Risk records:** NONE  
**Prisma schema / migrations:** NO

---

## Objective

Formally evaluate Phase 4C Logistic Regression and Phase 4D Decision Tree baselines on the **Phase 4B held-out test partitions** for:

- Diabetes
- Hypertension
- Cardiovascular disease

This is the first phase authorized to use the test set.

Outputs are **held-out classification performance / model-estimated risk** — not diagnostic accuracy and not Zimbabwean clinical validation.

## Protocol

```text
Load Phase 4C/4D joblib Pipeline (no fit)
        ↓
Load Phase 4B X_test / y_test (same rows for LR and DT)
        ↓
predict_proba → positive-class probability
        ↓
threshold = 0.50 (untuned)
        ↓
HELD-OUT TEST EVALUATION metrics + curves + calibration + bootstrap CIs
        ↓
Per-disease LR vs DT comparison + candidate recommendation
```

## Reproduce

```bash
cd ml
source .venv/bin/activate
PYTHONPATH=src python scripts/evaluate_models.py
pytest -q tests/test_phase4e_evaluation.py
```

## Metrics

For every disease × algorithm:

| Metric | Notes |
|--------|-------|
| Accuracy | Interpret with prevalence |
| Precision | Positive predictive value |
| Recall / Sensitivity | Positive class |
| Specificity | TN / (TN + FP) |
| NPV | Negative predictive value |
| F1 | Harmonic mean |
| ROC-AUC | From probabilities |
| PR-AUC | Average precision |
| Brier score | Calibration-related |

Also stored:

- Confusion matrix (TN, FP, FN, TP)
- Positive-class prevalence
- ROC / PR curve points (subsampled to ≤500 points when large; AUC from full curve)
- Calibration curve (10 uniform bins) + Brier
- Bootstrap 95% CIs (seed 42; 200 resamples for BRFSS diseases; 1000 for CVD)
- Model complexity + descriptive interpretability

## Fair comparison contract

Per disease, LR and DT use:

- identical test rows
- identical target definition
- identical threshold `0.50`
- identical metric definitions

Validation baseline reports from Phase 4C/4D are **not overwritten**.

## Artefacts

| Path | Contents |
|------|----------|
| `ml/reports/evaluation/<disease>_<algorithm>_test.json` | Full held-out report |
| `ml/reports/evaluation/<disease>_comparison.json` | LR vs DT comparison |
| `ml/reports/evaluation/phase4e_summary.json` | Overall summary |
| `ml/configs/evaluation/phase4e.yaml` | Evaluation config |

## Candidate recommendations (research only)

| Disease | Recommendation | Status |
|---------|----------------|--------|
| Diabetes | Logistic Regression | candidate for further development |
| Hypertension | Logistic Regression | candidate for further development |
| CVD | no clear winner | inconclusive (small test n≈61) |

These are **not** clinically validated models.

## Limitations (mandatory)

- Diabetes / Hypertension: BRFSS-derived **U.S.** survey population
- CVD: small Cleveland sample → wide CIs / metric instability
- **Not** external validation on Zimbabwean patients
- Performance ≠ Zimbabwean clinical validity
- Threshold optimization deferred
- No causal interpretation of coefficients / importances

## Deferred

- Threshold optimization
- Hyperparameter tuning
- Zimbabwe external validation
- FastAPI `/ml/v1/predict`
- Next.js risk UI
- RiskAssessment / RiskPrediction writes

## Stop line

**PHASE 4E COMPLETE / PHASE 4F NOT STARTED**
