# AfriCare ML Experiments

**Status:** Phase 4G FastAPI inference complete — authenticated `/ml/v1/predict` via Phase 4F registry; **no Next.js integration**; **no RiskAssessment/RiskPrediction writes**.

See also: `docs/ML_PHASE4B_PREPARATION.md`, `docs/ML_PHASE4C_LOGISTIC_REGRESSION.md`, `docs/ML_PHASE4D_DECISION_TREE.md`, `docs/ML_PHASE4E_MODEL_EVALUATION.md`, `docs/ML_PHASE4F_MODEL_VERSIONING.md`, `docs/ML_PHASE4G_FASTAPI_SERVICE.md`, `docs/ML_PHASE4H_NEXTJS_INTEGRATION.md`.

---

## Purpose

The ML research component investigates and compares:

1. **Decision Tree**
2. **Logistic Regression**

for **risk prediction / classification** of:

- Diabetes risk
- Hypertension risk
- Cardiovascular disease risk

Outputs are **decision-support** signals (**model-estimated risk** / **predicted risk probability** / **risk classification**), **not** clinical diagnoses.

---

## Algorithms

### Decision Tree (Phase 4D — complete)

- Interpretable rule-like splits useful for clinical explanation in a Capstone setting
- Numeric scaling omitted (`scale_numeric=false`); same Phase 4B features/splits as LR
- Baselines: `DT-DIABETES-001`, `DT-HYPERTENSION-001`, `DT-CVD-001` (max_depth=5, class_weight=balanced)

### Logistic Regression (Phase 4C — complete)

- Strong, well-understood baseline for binary risk classification
- Coefficients support transparent discussion of feature influence (with caveats)
- Requires careful preprocessing (encoding, scaling where appropriate)
- Baselines: `LR-DIABETES-001`, `LR-HYPERTENSION-001`, `LR-CVD-001`

Fair comparison (Phase 4E) requires **identical feature sets**, **identical train/validation/test splits**, and **the same evaluation metrics** within each disease experiment.

---

## Datasets (Phase 4B)

| Disease | Dataset decision |
|---------|------------------|
| Diabetes | CDC Diabetes Health Indicators — acquired & prepared |
| CVD | UCI Heart Disease Cleveland — acquired & prepared |
| Hypertension | BRFSS `HighBP` — **APPROVED** & prepared (limitations documented) |
| Zimbabwe STEPS | Aggregate context only; microdata not publicly downloadable |

Disease-specific datasets are required. Do not merge unrelated tables merely to increase N.

Provenance: `docs/datasets/provenance/`.

---

## Feature & target definitions

- Targets: `docs/ML_TARGETS.md` + `ml/configs/diseases/`
- Features: `docs/ML_FEATURES.md` + `ml/configs/feature_schemas/`
- Defaults: `ml/configs/experiment.defaults.yaml` (`random_seed: 42`, stratified holdout)

---

## Future preprocessing (Phase 4B — implemented as definitions)

Completed in Phase 4B:

- Download approved raw files into `ml/data/raw/`
- Structural validation, profiling, leakage audit
- Target preparation and stratified train/val/test splits
- sklearn `ColumnTransformer` / `Pipeline` builders (no classifier)

Still deferred to training phases: fitting final transformers inside LR/DT training scripts.

---

## Training (Phases 4C–4D)

Phase **4C** (complete): Logistic Regression baselines via
`PYTHONPATH=src python scripts/train_logistic_regression.py`.

Phase **4D** (complete): Decision Tree baselines via
`PYTHONPATH=src python scripts/train_decision_tree.py`.

Training code lives under `ml/src/training/`.

---

## Evaluation (Phase 4E — complete)

Held-out test evaluation via
`PYTHONPATH=src python scripts/evaluate_models.py`.

Reports: `ml/reports/evaluation/`.  
Threshold remains `0.50` (untuned). Models are **not** refit during evaluation.

## Model registry (Phase 4F — complete)

Central registry: `ml/models/model_registry.json`

```bash
PYTHONPATH=src python scripts/build_model_registry.py
PYTHONPATH=src python scripts/validate_model_registry.py
```

Six models registered with SHA-256 checksums, lifecycle status, and Phase 4E evaluation linkage.

## FastAPI inference (Phase 4G — complete)

Service: `services/ml-api`  
Endpoints: `GET /ml/v1/health`, `GET /ml/v1/ready`, `POST /ml/v1/predict`  
Loads models only via Phase 4F registry IDs (SHA-256 verified).

## Next.js integration (Phase 4H — complete)

See `docs/ML_PHASE4H_NEXTJS_INTEGRATION.md`.  
Server-side risk APIs call FastAPI; EMR feature extraction; transactional `RiskAssessment` persistence.

## Clinical UI (Phase 4I — complete)

See `docs/ML_PHASE4I_CLINICAL_UI_EXPLAINABILITY.md`.

## AI security validation (Phase 4J — complete)

See `docs/ML_PHASE4J_AI_SECURITY_VALIDATION.md`.

## Future work (Phase 5+)

Surveillance remains deferred. A chart-compatible risk model requires a new evaluation.

---

## Reproducibility requirements

Every Capstone-facing experiment must record:

- Dataset identifier and ethics/provenance notes
- Preprocessing configuration
- Hyperparameters
- Random seeds
- Train/test split method
- Library versions (`scikit-learn`, `pandas`, `numpy`)
- Commands used to reproduce the run

Inference serving uses `services/ml-api/` and must load the same artefact versions referenced in evaluation reports.

---

## Zimbabwe deployment context

Training populations for public candidates are **not** Zimbabwean.  
Document population shift explicitly (`docs/datasets/ZIMBABWE_CONTEXT.md`).  
Do not claim U.S. datasets represent Zimbabwe.

---

## Phase checklist

| Phase | Content |
|-------|---------|
| 0 | Directory scaffold |
| 4A | Data/research foundation |
| 4B | Acquisition, preparation, leakage, splits, preprocessing defs |
| **4C** | **Logistic Regression baselines — complete (test set unused)** |
| **4D** | **Decision Tree baselines — complete (test set unused; no LR comparison)** |
| **4E** | **Held-out evaluation & comparison — complete** |
| **4F** | **Model registry & persistence — complete** |
| **4G** | **FastAPI inference service — complete** |
| 4H | Next.js risk integration — not started |
