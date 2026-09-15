"""Probability calibration analysis (descriptive — not clinical calibration)."""

from __future__ import annotations

from typing import Any

import numpy as np
from sklearn.calibration import calibration_curve
from sklearn.metrics import brier_score_loss


def calibration_payload(
    y_true: np.ndarray,
    y_prob: np.ndarray,
    *,
    n_bins: int = 10,
    strategy: str = "uniform",
) -> dict[str, Any]:
    """
    Produce calibration-curve points and Brier score.

    Not claimed to be clinically calibrated for Zimbabwean patients.
    """
    y_true = np.asarray(y_true, dtype=int)
    y_prob = np.asarray(y_prob, dtype=float)
    brier = float(brier_score_loss(y_true, y_prob))

    if len(np.unique(y_true)) < 2 or len(y_true) < n_bins:
        return {
            "method": strategy,
            "n_bins": n_bins,
            "brier_score": brier,
            "mean_predicted_probability": [],
            "observed_fraction_positive": [],
            "bin_counts": [],
            "note": "Calibration curve skipped (insufficient class diversity or sample size)",
            "clinical_note": (
                "Descriptive research calibration only — not Zimbabwean clinical calibration."
            ),
        }

    frac_pos, mean_pred = calibration_curve(
        y_true,
        y_prob,
        n_bins=n_bins,
        strategy=strategy,
    )
    # Approximate bin counts via digitize for transparency.
    edges = np.linspace(0.0, 1.0, n_bins + 1)
    bin_ids = np.digitize(y_prob, edges[1:-1], right=False)
    counts = [int(np.sum(bin_ids == i)) for i in range(n_bins)]

    return {
        "method": strategy,
        "n_bins": n_bins,
        "brier_score": brier,
        "mean_predicted_probability": [float(x) for x in mean_pred],
        "observed_fraction_positive": [float(x) for x in frac_pos],
        "bin_counts": counts,
        "clinical_note": (
            "Descriptive research calibration only — not Zimbabwean clinical calibration."
        ),
    }
