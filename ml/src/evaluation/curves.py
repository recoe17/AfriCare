"""ROC / PR curve artefacts for Phase 4E (machine-readable)."""

from __future__ import annotations

from typing import Any

import numpy as np
from sklearn.metrics import (
    average_precision_score,
    precision_recall_curve,
    roc_auc_score,
    roc_curve,
)


def _subsample_curve(
    *arrays: np.ndarray,
    max_points: int = 500,
) -> list[list[float]]:
    """Keep endpoints and evenly spaced interior points for large curves."""
    n = len(arrays[0])
    if n <= max_points:
        return [[float(x) for x in arr] for arr in arrays]
    idx = np.unique(np.linspace(0, n - 1, max_points).astype(int))
    return [[float(x) for x in arr[idx]] for arr in arrays]


def roc_curve_payload(
    y_true: np.ndarray,
    y_prob: np.ndarray,
    *,
    max_points: int = 500,
) -> dict[str, Any]:
    y_true = np.asarray(y_true, dtype=int)
    y_prob = np.asarray(y_prob, dtype=float)
    if len(np.unique(y_true)) < 2:
        return {
            "fpr": [],
            "tpr": [],
            "thresholds": [],
            "roc_auc": float("nan"),
            "note": "ROC undefined with a single class in y_true",
        }
    fpr, tpr, thresholds = roc_curve(y_true, y_prob)
    fpr_s, tpr_s = _subsample_curve(fpr, tpr, max_points=max_points)
    if len(thresholds) <= max_points:
        thr_s = [float(x) for x in thresholds]
    else:
        idx = np.unique(np.linspace(0, len(thresholds) - 1, max_points).astype(int))
        thr_s = [float(x) for x in thresholds[idx]]
    return {
        "fpr": fpr_s,
        "tpr": tpr_s,
        "thresholds": thr_s,
        "roc_auc": float(roc_auc_score(y_true, y_prob)),
        "n_raw_points": int(len(fpr)),
        "stored_points": int(len(fpr_s)),
        "subsampled": bool(len(fpr) > max_points),
    }


def pr_curve_payload(
    y_true: np.ndarray,
    y_prob: np.ndarray,
    *,
    max_points: int = 500,
) -> dict[str, Any]:
    y_true = np.asarray(y_true, dtype=int)
    y_prob = np.asarray(y_prob, dtype=float)
    if len(np.unique(y_true)) < 2:
        return {
            "precision": [],
            "recall": [],
            "thresholds": [],
            "pr_auc": float("nan"),
            "note": "PR curve undefined with a single class in y_true",
        }
    precision, recall, thresholds = precision_recall_curve(y_true, y_prob)
    precision_s, recall_s = _subsample_curve(precision, recall, max_points=max_points)
    if len(thresholds) <= max_points:
        thr_s = [float(x) for x in thresholds]
    else:
        idx = np.unique(np.linspace(0, len(thresholds) - 1, max_points).astype(int))
        thr_s = [float(x) for x in thresholds[idx]]
    return {
        "precision": precision_s,
        "recall": recall_s,
        "thresholds": thr_s,
        "pr_auc": float(average_precision_score(y_true, y_prob)),
        "n_raw_points": int(len(precision)),
        "stored_points": int(len(precision_s)),
        "subsampled": bool(len(precision) > max_points),
    }
