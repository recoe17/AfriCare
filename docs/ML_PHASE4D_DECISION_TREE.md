# Phase 4D — Decision Tree Pipeline

**Status:** Complete (research baselines)  
**Logistic Regression:** Unmodified (Phase 4C)  
**Test-set evaluation / LR vs DT comparison:** NOT performed (Phase 4E)  
**Inference / RiskAssessment / RiskPrediction:** NONE

---

## Objective

Train reproducible **Decision Tree** baselines for:

- diabetes → `DT-DIABETES-001`
- hypertension → `DT-HYPERTENSION-001`
- cardiovascular_disease → `DT-CVD-001`

using the **same** Phase 4B prepared splits and feature contracts as Logistic Regression.

Outputs are **model-estimated risk / predicted risk probability / risk classification** — not diagnoses.

## Architecture

```text
Phase 4B prepared CSV splits
        ↓
load train + validation only (test unused)
        ↓
Pipeline([
  preprocessor (median/mode impute + one-hot; NO StandardScaler),
  DecisionTreeClassifier(max_depth=5, class_weight='balanced', ...)
])
        ↓
fit on train
        ↓
VALIDATION BASELINE metrics on train + validation
        ↓
persist model.joblib + metadata.json + report JSON
```

## Configuration

`ml/configs/algorithms/decision_tree.yaml`

| Setting | Value | Notes |
|---------|-------|-------|
| `random_state` | 42 | Project seed |
| `class_weight` | balanced | Aligned with 4B/4C |
| `criterion` | gini | Baseline |
| `max_depth` | 5 | Conservative — **not optimized** |
| `min_samples_split` | 2 | Baseline |
| `min_samples_leaf` | 1 | Baseline |
| `decision_threshold` | 0.5 | Untuned |
| `scale_numeric` | false | Trees do not need scaling |
| SMOTE | not used | |

## Preprocessing decision

Reuses Phase 4B `build_feature_preprocessor` with **`scale_numeric=False`**.  
Imputation and categorical one-hot encoding remain; StandardScaler is omitted because tree splits are threshold-based.

## Hold-out rules

- Test split **not loaded** (`include_test=False`)
- Validation metrics labeled **VALIDATION BASELINE** only
- No hyperparameter search, depth tuning, or threshold tuning
- **No comparison** to Logistic Regression in this phase

## Tree structure (descriptive)

Recorded per model in metadata/reports (not used for tuning):

| Model | Depth | Nodes | Leaves | Features |
|-------|-------|-------|--------|----------|
| DT-DIABETES-001 | 5 | 63 | 32 | 21 |
| DT-HYPERTENSION-001 | 5 | 63 | 32 | 21 |
| DT-CVD-001 | 5 | 49 | 25 | 25 |

## Reproduce

```bash
cd ml
source .venv/bin/activate
PYTHONPATH=src python scripts/train_decision_tree.py
pytest -q tests/test_phase4d_decision_tree.py
```

## Artefacts

| Path | Contents |
|------|----------|
| `ml/models/decision_tree/<disease>/model.joblib` | Fitted Pipeline |
| `ml/models/decision_tree/<disease>/metadata.json` | Model card |
| `ml/models/decision_tree/manifest.yaml` | Registry index |
| `ml/reports/decision_tree/<disease>_baseline.json` | VALIDATION BASELINE + tree structure |
| `ml/reports/decision_tree/phase4d_summary.json` | Run summary |

## Clinical boundary

Disclaimer: `DECISION_SUPPORT_NOT_DIAGNOSIS`  
No EMR writes, no FastAPI predict, no Next.js risk UI.

## Stop line

**PHASE 4D COMPLETE / PHASE 4E NOT STARTED**
