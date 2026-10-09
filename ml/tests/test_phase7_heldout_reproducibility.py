"""Phase 7 check: held-out point metrics match the saved Phase 4E reports.

Does not retrain, retune the 0.50 threshold, or rewrite report files.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

import pytest

ML_ROOT = Path(__file__).resolve().parents[1]
SRC_ROOT = ML_ROOT / "src"
if str(SRC_ROOT) not in sys.path:
    sys.path.insert(0, str(SRC_ROOT))

from evaluation.evaluate import _predict_positive_proba  # noqa: E402
from evaluation.artifact_loader import load_model_artifact  # noqa: E402
from evaluation.metrics import compute_classification_metrics  # noqa: E402
from training.dataset_loader import load_prepared_disease  # noqa: E402

DISEASES = ("diabetes", "hypertension", "cardiovascular_disease")
ALGORITHMS = ("logistic_regression", "decision_tree")
METRIC_KEYS = (
    "accuracy",
    "precision",
    "recall",
    "specificity",
    "f1",
    "roc_auc",
    "pr_auc",
    "brier_score",
)

has_inputs = all(
    (ML_ROOT / "data" / "processed" / disease / "manifest.json").exists() for disease in DISEASES
) and all(
    (ML_ROOT / "models" / algorithm / disease / "model.joblib").exists()
    for algorithm in ALGORITHMS
    for disease in DISEASES
)


@pytest.mark.skipif(not has_inputs, reason="prepared data or model artefacts missing")
@pytest.mark.parametrize("algorithm", ALGORITHMS)
@pytest.mark.parametrize("disease", DISEASES)
def test_saved_heldout_point_metrics_match_registered_artefacts(algorithm: str, disease: str) -> None:
    report_path = ML_ROOT / "reports" / "evaluation" / f"{disease}_{algorithm}_test.json"
    saved = json.loads(report_path.read_text(encoding="utf-8"))
    model_path = ML_ROOT / "models" / algorithm / disease / "model.joblib"
    mtime = model_path.stat().st_mtime

    prepared = load_prepared_disease(disease, include_test=True)
    artifact = load_model_artifact(algorithm, disease)
    assert artifact.pipeline is not None
    y_prob = _predict_positive_proba(artifact.pipeline, prepared.X_test)
    scored = compute_classification_metrics(prepared.y_test.to_numpy(), y_prob, threshold=0.5)

    for key in METRIC_KEYS:
        assert scored["metrics"][key] == pytest.approx(saved["metrics"][key], rel=1e-9, abs=1e-12)
    assert scored["confusion_matrix"] == saved["confusion_matrix"]
    assert saved["threshold"] == 0.5
    assert saved["models_retrained"] is False
    assert model_path.stat().st_mtime == mtime
