# Phase 4B Dataset Preparation Summary

**Status:** Complete  
**Training runs:** NONE  
**Model artefacts:** NONE

## Datasets acquired (raw immutable)

| Disease | File | Access date | SHA-256 (prefix) | Rows |
|---------|------|-------------|------------------|------|
| Diabetes | `ml/data/raw/cdc_diabetes_health_indicators.csv` | 2026-09-15 | `0f8ff13c40c0908f…` | 253,680 |
| CVD | `ml/data/raw/processed.cleveland.data` | 2026-09-15 | `a74b7efa387bc9d1…` | 303 |
| Hypertension | Same BRFSS indicators file as diabetes (`HighBP` target) | 2026-09-15 | same as diabetes | 253,680 |

Full hashes in `ml/data/raw/_acquisition/*.json` (local; not committed).

## Hypertension decision

**APPROVED** for research preparation (with limitations).

Rationale:

1. Documented binary `HighBP` target suitable for supervised classification
2. Sufficient predictors after excluding `HighBP` (leakage-controlled)
3. Public CC BY 4.0 BRFSS-indicators lineage
4. Limitations retained: self-report ≠ clinical HTN; US population; sparse AfriCare EMR mapping

Not marked `PENDING_DATASET_SELECTION`.

## Reproduce

```bash
cd ml
source .venv/bin/activate
pip install -r requirements.txt
# Optional re-acquire (skips if raw files exist):
PYTHONPATH=src python scripts/acquire_datasets.py
PYTHONPATH=src python scripts/prepare_datasets.py
pytest -q
```

## Outputs

- `ml/data/processed/{diabetes,hypertension,cardiovascular_disease}/`
  - `cleaned.csv`, `X_{train,val,test}.csv`, `y_{train,val,test}.csv`, `manifest.json`
- `ml/reports/*_profile.json`, `*_leakage.json`, `phase4b_preparation_summary.json`

## Explicit non-goals completed as deferred

Phase 4C–4I: training, evaluation metrics, model files, FastAPI predict, Next.js risk UI, RiskAssessment/RiskPrediction writes — **not started**.
