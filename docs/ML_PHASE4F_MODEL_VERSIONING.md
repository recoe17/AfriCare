# Phase 4F — Model Versioning & Persistence

**Status:** Complete  
**Models retrained:** NO  
**FastAPI inference:** NONE (Phase 4G)  
**Prisma schema / migrations:** NO

---

## Objective

Establish an immutable, traceable model registry for Phase 4C/4D research artefacts so Phase 4G can load models by stable ID without filesystem path knowledge.

## Registered models

| Model ID | Algorithm | Disease | Status |
|----------|-----------|---------|--------|
| LR-DIABETES-001 | Logistic Regression | diabetes | CANDIDATE |
| DT-DIABETES-001 | Decision Tree | diabetes | RESEARCH_BASELINE |
| LR-HYPERTENSION-001 | Logistic Regression | hypertension | CANDIDATE |
| DT-HYPERTENSION-001 | Decision Tree | hypertension | RESEARCH_BASELINE |
| LR-CVD-001 | Logistic Regression | cardiovascular_disease | CANDIDATE |
| DT-CVD-001 | Decision Tree | cardiovascular_disease | CANDIDATE |

All models remain **research/candidate** — not production or clinically validated.

## Candidate policy (Phase 4E)

- **Diabetes:** LR-DIABETES-001 candidate; DT-DIABETES-001 research baseline
- **Hypertension:** LR-HYPERTENSION-001 candidate; DT-HYPERTENSION-001 research baseline
- **CVD:** no clear winner — LR-CVD-001 and DT-CVD-001 both CANDIDATE (small test n≈61; uncertainty documented)

## Semantic versioning

| Level | Meaning |
|-------|---------|
| **MAJOR** | Incompatible contract change (target, feature semantics, preprocessing, algorithm family) |
| **MINOR** | Compatible improvement (retrain on approved dataset update) |
| **PATCH** | Metadata/artefact correction without prediction semantic change |

Current versions: `0.1.0-phase4c-baseline` (LR), `0.1.0-phase4d-baseline` (DT).  
**Never mutate registered artefacts in place** — new training → new ID/version.

## Registry

Central file: `ml/models/model_registry.json`

Each entry includes:

- `model_id`, `model_version`, `algorithm`, `disease`, `status`
- `artifact_path`, `artifact_sha256`, `metadata_path`
- `dataset_id`, `dataset_version`, `target_definition`
- `feature_schema_version`, `preprocessing_version`
- `experiment_id`, `training_phase`, `evaluation_phase`, `evaluation_report`
- `classification_threshold`, `contract` (for Phase 4G input validation)
- Row counts, hyperparameters, tree structure (DT)

## Integrity

```python
from registry import get_registry, ModelLoader

registry = get_registry()
registry.verify("LR-DIABETES-001")  # SHA-256 + metadata checks

loader = ModelLoader()
model = loader.get_model("LR-DIABETES-001")  # never arbitrary paths
```

## Commands

```bash
cd ml
source .venv/bin/activate
PYTHONPATH=src python scripts/build_model_registry.py
PYTHONPATH=src python scripts/validate_model_registry.py
pytest -q tests/test_phase4f_model_registry.py
```

## Security

- Model IDs validated (`LR-DIABETES-001` pattern only)
- Path traversal rejected (`..`, `/`, `\` in IDs)
- Arbitrary filesystem loading forbidden — registry resolves paths
- Artefacts are trusted internal serializations; no patient-level data stored

## Research vs production

```text
ALL CURRENT MODELS = research/candidate artefacts
NONE = production inference artefacts
NONE = clinically validated
```

## Stop line

**PHASE 4F COMPLETE / PHASE 4G NOT STARTED**
