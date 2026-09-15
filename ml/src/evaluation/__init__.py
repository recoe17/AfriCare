"""Evaluation package — Phase 4E held-out test evaluation & comparison.

Never invent metrics. Never retrain models during evaluation.
"""

from evaluation.artifact_loader import (
    ArtifactContractError,
    load_model_artifact,
    load_phase4e_config,
)
from evaluation.compare import compare_disease_reports
from evaluation.evaluate import evaluate_all, evaluate_disease, evaluate_model_on_test
from evaluation.metrics import compute_classification_metrics

__all__ = [
    "ArtifactContractError",
    "compare_disease_reports",
    "compute_classification_metrics",
    "evaluate_all",
    "evaluate_disease",
    "evaluate_model_on_test",
    "load_model_artifact",
    "load_phase4e_config",
]
