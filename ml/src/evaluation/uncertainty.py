"""Bootstrap confidence intervals for held-out metrics (evaluation uncertainty only)."""

from __future__ import annotations

from typing import Any

import numpy as np
from sklearn.metrics import accuracy_score, roc_auc_score

from evaluation.metrics import specificity_score


def _safe_recall(y_true: np.ndarray, y_pred: np.ndarray) -> float:
    tp = int(np.sum((y_true == 1) & (y_pred == 1)))
    fn = int(np.sum((y_true == 1) & (y_pred == 0)))
    denom = tp + fn
    if denom == 0:
        return float("nan")
    return float(tp / denom)


def bootstrap_metric_cis(
    y_true: np.ndarray,
    y_prob: np.ndarray,
    *,
    threshold: float = 0.5,
    n_resamples: int = 500,
    confidence_level: float = 0.95,
    random_state: int = 42,
) -> dict[str, Any]:
    """
    Nonparametric bootstrap CIs sampled from the held-out test observations only.

    Does not retrain models. Does not alter the original test set.
    """
    y_true = np.asarray(y_true, dtype=int)
    y_prob = np.asarray(y_prob, dtype=float)
    n = len(y_true)
    rng = np.random.default_rng(random_state)
    alpha = (1.0 - confidence_level) / 2.0

    point_pred = (y_prob >= threshold).astype(int)
    point = {
        "accuracy": float(accuracy_score(y_true, point_pred)),
        "recall": _safe_recall(y_true, point_pred),
        "sensitivity": _safe_recall(y_true, point_pred),
        "specificity": specificity_score(y_true, point_pred),
        "roc_auc": (
            float(roc_auc_score(y_true, y_prob))
            if len(np.unique(y_true)) > 1
            else float("nan")
        ),
    }

    collectors: dict[str, list[float]] = {k: [] for k in point}

    for _ in range(int(n_resamples)):
        idx = rng.integers(0, n, size=n)
        yt = y_true[idx]
        yp = y_prob[idx]
        yhat = (yp >= threshold).astype(int)
        collectors["accuracy"].append(float(accuracy_score(yt, yhat)))
        collectors["recall"].append(_safe_recall(yt, yhat))
        collectors["sensitivity"].append(_safe_recall(yt, yhat))
        collectors["specificity"].append(specificity_score(yt, yhat))
        if len(np.unique(yt)) > 1:
            collectors["roc_auc"].append(float(roc_auc_score(yt, yp)))
        else:
            collectors["roc_auc"].append(float("nan"))

    intervals: dict[str, Any] = {}
    for key, values in collectors.items():
        arr = np.asarray(values, dtype=float)
        finite = arr[np.isfinite(arr)]
        if len(finite) == 0:
            intervals[key] = {
                "estimate": point[key],
                "ci_low": float("nan"),
                "ci_high": float("nan"),
                "n_valid_resamples": 0,
            }
            continue
        low = float(np.quantile(finite, alpha))
        high = float(np.quantile(finite, 1.0 - alpha))
        est = point[key]
        if np.isfinite(est):
            low = min(low, est)
            high = max(high, est)
        intervals[key] = {
            "estimate": est,
            "ci_low": low,
            "ci_high": high,
            "n_valid_resamples": int(len(finite)),
        }

    return {
        "method": "nonparametric_bootstrap",
        "n_resamples": int(n_resamples),
        "confidence_level": float(confidence_level),
        "random_state": int(random_state),
        "sampled_from": "held_out_test_observations_only",
        "used_for_tuning": False,
        "intervals": intervals,
    }


def assert_ci_ordering(intervals: dict[str, Any]) -> None:
    for key, payload in intervals.items():
        est = payload.get("estimate")
        low = payload.get("ci_low")
        high = payload.get("ci_high")
        if any(
            v is None or (isinstance(v, float) and np.isnan(v))
            for v in (est, low, high)
        ):
            continue
        if not (low <= est <= high):
            raise ValueError(f"CI ordering invalid for {key}: {low}, {est}, {high}")
