# AfriCare Machine Learning Research

This directory holds the **research and experimentation** code for AfriCare’s supervised
NCD **risk-prediction** component (decision support — not diagnosis).

## Scope

Targets:

- Diabetes — model-estimated risk / classification
- Hypertension — model-estimated risk / classification
- Cardiovascular disease — model-estimated risk / classification

Algorithms (baselines trained; held-out comparison in Phase 4E; registry in Phase 4F):

- Logistic Regression (Phase 4C)
- Decision Tree (Phase 4D)

## Layout

```text
ml/
├── requirements.txt
├── configs/           # experiment defaults, diseases, algorithms, evaluation, registry
├── data/
│   ├── raw/
│   ├── interim/
│   ├── processed/
│   └── external/
├── scripts/
│   ├── acquire_datasets.py
│   ├── prepare_datasets.py
│   ├── train_logistic_regression.py
│   ├── train_decision_tree.py
│   ├── evaluate_models.py
│   ├── build_model_registry.py
│   └── validate_model_registry.py
├── src/
│   ├── common/
│   ├── preprocessing/
│   ├── training/
│   ├── evaluation/
│   ├── registry/      # Phase 4F model versioning
│   └── inference/
├── models/
│   ├── model_registry.json
│   ├── logistic_regression/
│   └── decision_tree/
├── reports/
├── tests/
└── README.md
```

## Rules

1. Models are **decision-support** tools, not diagnostic systems.
2. Never fabricate metrics.
3. Registered artefacts are **immutable** — new training → new version/ID.
4. Inference serving lives in `services/ml-api/` (Phase 4G), not Next.js.
5. Load models by registry ID — never arbitrary filesystem paths.

## Environment

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
PYTHONPATH=src python scripts/acquire_datasets.py
PYTHONPATH=src python scripts/prepare_datasets.py
PYTHONPATH=src python scripts/train_logistic_regression.py
PYTHONPATH=src python scripts/train_decision_tree.py
PYTHONPATH=src python scripts/evaluate_models.py
PYTHONPATH=src python scripts/build_model_registry.py
PYTHONPATH=src python scripts/validate_model_registry.py
pytest -q
```

## Phase status

| Phase | Status |
|-------|--------|
| 0 | Scaffold |
| 4A | Research foundation |
| **4B** | **Dataset preparation — complete** |
| **4C** | **Logistic Regression baselines — complete** |
| **4D** | **Decision Tree baselines — complete** |
| **4E** | **Held-out evaluation — complete** |
| **4F** | **Model registry & persistence — complete** |
| **4G** | **FastAPI inference — complete** (`services/ml-api`) |
| 4H+ | Next.js risk integration — **not started** |
