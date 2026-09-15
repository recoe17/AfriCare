# Phase 4A — ML Data & Research Foundation

**Status:** Complete (extended by Phase 4B preparation)  
**Phase 4B:** Dataset acquisition, profiling, targets, features, leakage, splits, preprocessing definitions — see `docs/ML_PHASE4B_PREPARATION.md`.

**Does not include (through 4B):** model training, model files, inference endpoints, Next.js risk integration, or `RiskPrediction` / `RiskAssessment` creation from ML.

---

## Objective

Establish the research, data, Python environment, experiment structure, feature definitions, target definitions, and reproducibility foundation for AfriCare’s supervised NCD risk-prediction pipeline.

## AI scope (fixed)

| Item | Value |
|------|--------|
| AI type | Supervised machine learning |
| Task | Classification / clinical **risk** prediction |
| Algorithms | Logistic Regression; Decision Tree |
| Conditions | Diabetes; Hypertension; Cardiovascular Disease |
| Product language | Model-estimated risk / predicted risk probability / risk classification |
| Clinical role | Decision support — clinician remains responsible |

### Clinical boundary (non-negotiable)

ML must **not**:

- diagnose patients
- prescribe medication
- automatically change treatment
- replace clinicians
- automatically create diagnoses, medications, lab results, or vital signs

Persisted product predictions (later phases) already have Prisma fields for `disclaimerCode` defaulting to `DECISION_SUPPORT_NOT_DIAGNOSIS`.

---

## Reused infrastructure

| Asset | Role |
|-------|------|
| `ml/` | Research tree (extended in 4A) |
| `services/ml-api/` | FastAPI serving (health only until 4G) |
| Prisma `RiskAssessment` / `RiskAssessmentDisease` / `RiskPrediction` | Future persistence contract (unused by 4A runtime) |
| `docs/ML_EXPERIMENTS.md` | Experiment planning (updated) |
| Docker Compose `ml-api` | Unchanged health service |

**Schema changed:** NO  
**Migration created:** NO

---

## Directory layout (Phase 4A)

```text
ml/
├── requirements.txt          # research Python deps
├── configs/
│   ├── experiment.defaults.yaml
│   ├── diseases/
│   │   ├── diabetes.yaml
│   │   ├── hypertension.yaml
│   │   └── cardiovascular_disease.yaml
│   └── feature_schemas/
│       ├── diabetes_brfss_v0_1.yaml
│       ├── hypertension_brfss_v0_1.yaml
│       └── cvd_cleveland_v0_1.yaml
├── data/                     # raw/interim/processed/external (gitignored bulk)
├── experiments/              # future run manifests
├── models/                   # empty of trained artefacts in 4A
├── reports/                  # empty of metrics in 4A
├── src/common/               # paths, config loaders, clinical boundary
└── tests/test_phase4a_foundation.py
```

Documentation:

```text
docs/ML_DATA_FOUNDATION.md          ← this file
docs/ML_TARGETS.md
docs/ML_FEATURES.md
docs/datasets/DATASET_COMPARISON.md
docs/datasets/ZIMBABWE_CONTEXT.md
docs/datasets/provenance/*.md
```

---

## Dataset strategy

Disease-specific datasets / experiment definitions. See comparison table in `docs/datasets/DATASET_COMPARISON.md`.

| Disease | Phase 4B status |
|---------|-----------------|
| Diabetes | CDC Diabetes Health Indicators acquired & prepared |
| CVD | UCI Heart Disease Cleveland acquired & prepared |
| Hypertension | BRFSS `HighBP` **APPROVED** & prepared (with limitations) |
| Zimbabwe STEPS | Aggregate context only; microdata not publicly available |

Phase 4B outputs live under `ml/data/processed/` with manifests and reports under `ml/reports/`.

---

## Targets & features

- Targets: `docs/ML_TARGETS.md` + `ml/configs/diseases/*.yaml`
- Features: `docs/ML_FEATURES.md` + `ml/configs/feature_schemas/*.yaml`
- Feature schema version string: `0.1.0-research` (aligns with future `RiskPrediction.featureSchemaVersion` usage)

---

## Reproducibility contract (defaults)

From `ml/configs/experiment.defaults.yaml`:

- `random_seed: 42`
- Stratified holdout: test 20%, validation 20% of remaining train
- Algorithms compared on identical feature sets / splits / metrics (executed later)
- Metrics written only from real runs (never fabricated)

---

## Python environment

```bash
cd ml
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
PYTHONPATH=src pytest tests -q
```

Serving dependencies remain in `services/ml-api/requirements.txt` (API-only until Phase 4G).

---

## Mapping to product enums

| Research key | Prisma `RiskDisease` |
|--------------|----------------------|
| diabetes | `DIABETES` |
| hypertension | `HYPERTENSION` |
| cardiovascular_disease | `CARDIOVASCULAR_DISEASE` |

| Research key | Prisma `RiskAlgorithm` |
|--------------|------------------------|
| logistic_regression | `LOGISTIC_REGRESSION` |
| decision_tree | `DECISION_TREE` |

---

## Explicitly out of scope (later sub-phases)

| Sub-phase | Work |
|-----------|------|
| 4B | Dataset download, preparation, feature engineering |
| 4C | Logistic Regression training |
| 4D | Decision Tree training |
| 4E | Evaluation & comparison |
| 4F | Model versioning & persistence |
| 4G | FastAPI prediction service |
| 4H | Next.js risk assessment integration |
| 4I | Clinical UI & explainability |
| 4J | AI security, testing & validation |

---

## Validation performed in 4A

- Config load + target/feature leakage checks (`ml/tests/test_phase4a_foundation.py`)
- No `*.joblib` / `*.pkl` artefacts introduced
- Existing Next.js / Prisma suites remain the application regression path
