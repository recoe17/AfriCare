# Phase 4C — Logistic Regression Pipeline

**Status:** Complete (research baselines)  
**Decision Tree:** NOT trained (Phase 4D)  
**Test-set evaluation:** NOT performed (Phase 4E)  
**Inference / RiskAssessment / RiskPrediction:** NONE

---

## Objective

Train reproducible **Logistic Regression** baselines for:

- diabetes
- hypertension
- cardiovascular_disease

using **only** Phase 4B prepared splits and preprocessing builders.

Outputs are **model-estimated risk / predicted risk probability / risk classification** — not diagnoses.

## Architecture

```text
Phase 4B prepared CSV splits
        ↓
load train + validation only (test unused)
        ↓
Pipeline([
  preprocessor (median impute + StandardScaler [+ one-hot]),
  LogisticRegression(class_weight='balanced', ...)
])
        ↓
fit on train
        ↓
monitor metrics on train + validation
        ↓
persist model.joblib + metadata.json + report JSON
```

## Configuration

`ml/configs/algorithms/logistic_regression.yaml`

| Setting | Value | Rationale |
|---------|-------|-----------|
| `random_state` | 42 | Project seed |
| `class_weight` | balanced | Preferred Phase 4B imbalance strategy |
| `max_iter` | 2000 | Support larger BRFSS matrices |
| `solver` | lbfgs | L2 logistic regression default |
| `decision_threshold` | 0.5 | Untuned baseline |
| SMOTE | not used | Not justified for initial baseline |

## Leakage / hold-out rules

- Test split files are **not loaded** during Phase 4C training (`include_test=False`)
- Validation metrics are for **monitoring only** — no hyperparameter search, threshold tuning, or feature selection from validation
- Final Capstone held-out evaluation is **Phase 4E**

## Reproduce

```bash
cd ml
source .venv/bin/activate
pip install -r requirements.txt
# Requires Phase 4B processed data:
PYTHONPATH=src python scripts/train_logistic_regression.py
pytest -q tests/test_phase4c_logistic_regression.py
```

## Artefacts

| Path | Contents |
|------|----------|
| `ml/models/logistic_regression/<disease>/model.joblib` | Fitted Pipeline |
| `ml/models/logistic_regression/<disease>/metadata.json` | Model card / provenance |
| `ml/reports/logistic_regression/<disease>_baseline.json` | Train/val metrics + coefficients |
| `ml/reports/logistic_regression/phase4c_summary.json` | Run summary |

`*.joblib` files are gitignored; metadata/report JSON are intended for version control.

## Known notes

- sklearn may emit `OptimizeWarning: Unknown solver options: iprint` with some SciPy versions when using `lbfgs`. Training still completes (`n_iter_` reported in baseline reports). This is an upstream warning, not a suppressed convergence failure.
- Train/validation metrics in reports are **baseline monitoring only**, not Capstone final held-out results.
