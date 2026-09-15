"""Held-out classification metrics for Phase 4E (no model fitting)."""

from __future__ import annotations

from typing import Any

import numpy as np
from sklearn.metrics import (
    accuracy_score,
    average_precision_score,
    brier_score_loss,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
    roc_auc_score,
)


def assert_valid_probabilities(y_prob: np.ndarray, n_expected: int) -> None:
    y_prob = np.asarray(y_prob, dtype=float)
    if len(y_prob) != n_expected:
        raise ValueError(
            f"Probability length mismatch: got {len(y_prob)}, expected {n_expected}"
        )
    if np.any(y_prob < 0) or np.any(y_prob > 1):
        raise ValueError("Probabilities outside [0, 1]")
    if np.any(~np.isfinite(y_prob)):
        raise ValueError("Non-finite probabilities")


def confusion_counts(
    y_true: np.ndarray,
    y_pred: np.ndarray,
) -> dict[str, int]:
    tn, fp, fn, tp = confusion_matrix(y_true, y_pred, labels=[0, 1]).ravel()
    return {
        "tn": int(tn),
        "fp": int(fp),
        "fn": int(fn),
        "tp": int(tp),
    }


def specificity_score(y_true: np.ndarray, y_pred: np.ndarray) -> float:
    cm = confusion_counts(y_true, y_pred)
    denom = cm["tn"] + cm["fp"]
    if denom == 0:
        return float("nan")
    return float(cm["tn"] / denom)


def negative_predictive_value(y_true: np.ndarray, y_pred: np.ndarray) -> float:
    cm = confusion_counts(y_true, y_pred)
    denom = cm["tn"] + cm["fn"]
    if denom == 0:
        return float("nan")
    return float(cm["tn"] / denom)


def compute_classification_metrics(
    y_true: np.ndarray,
    y_prob: np.ndarray,
    *,
    threshold: float = 0.5,
) -> dict[str, Any]:
    """Compute held-out metrics from positive-class probabilities."""
    y_true = np.asarray(y_true, dtype=int)
    y_prob = np.asarray(y_prob, dtype=float)
    assert_valid_probabilities(y_prob, len(y_true))

    y_pred = (y_prob >= threshold).astype(int)
    cm = confusion_counts(y_true, y_pred)

    metrics: dict[str, Any] = {
        "accuracy": float(accuracy_score(y_true, y_pred)),
        "precision": float(precision_score(y_true, y_pred, zero_division=0)),
        "recall": float(recall_score(y_true, y_pred, zero_division=0)),
        "sensitivity": float(recall_score(y_true, y_pred, zero_division=0)),
        "specificity": specificity_score(y_true, y_pred),
        "npv": negative_predictive_value(y_true, y_pred),
        "f1": float(f1_score(y_true, y_pred, zero_division=0)),
        "brier_score": float(brier_score_loss(y_true, y_prob)),
    }

    if len(np.unique(y_true)) > 1:
        metrics["roc_auc"] = float(roc_auc_score(y_true, y_prob))
        metrics["pr_auc"] = float(average_precision_score(y_true, y_prob))
    else:
        metrics["roc_auc"] = float("nan")
        metrics["pr_auc"] = float("nan")

    return {
        "threshold": float(threshold),
        "metrics": metrics,
        "confusion_matrix": cm,
        "y_pred_positive_count": int(y_pred.sum()),
    }


def assert_metric_bounds(metrics: dict[str, float]) -> None:
    bounded = (
        "accuracy",
        "precision",
        "recall",
        "sensitivity",
        "specificity",
        "npv",
        "f1",
        "roc_auc",
        "pr_auc",
        "brier_score",
    )
    for key in bounded:
        val = metrics.get(key)
        if val is None or (isinstance(val, float) and np.isnan(val)):
            continue
        if not (0.0 <= float(val) <= 1.0):
            raise ValueError(f"Metric {key} out of bounds: {val}")
