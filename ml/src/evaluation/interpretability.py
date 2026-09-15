"""Descriptive interpretability artefacts (not causal claims)."""

from __future__ import annotations

from typing import Any

import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import Pipeline
from sklearn.tree import DecisionTreeClassifier


def _transformed_feature_names(pipeline: Pipeline) -> list[str]:
    pre = pipeline.named_steps["preprocessor"]
    if hasattr(pre, "get_feature_names_out"):
        return [str(x) for x in pre.get_feature_names_out()]
    clf = pipeline.named_steps["classifier"]
    n = int(getattr(clf, "n_features_in_", 0))
    return [f"feature_{i}" for i in range(n)]


def interpretability_payload(pipeline: Pipeline, algorithm: str) -> dict[str, Any]:
    """
    Research-only interpretability.

    Coefficients / importances are NOT causal clinical effects.
    """
    names = _transformed_feature_names(pipeline)
    clf = pipeline.named_steps["classifier"]
    note = (
        "Descriptive research interpretability only. "
        "Do not interpret as clinical causation. "
        "Feature names reflect post-preprocessing transformed columns where available."
    )

    if algorithm == "decision_tree":
        if not isinstance(clf, DecisionTreeClassifier):
            raise TypeError("Expected DecisionTreeClassifier")
        importances = np.asarray(clf.feature_importances_, dtype=float)
        ranked = sorted(
            (
                {"feature": names[i] if i < len(names) else f"feature_{i}", "importance": float(importances[i])}
                for i in range(len(importances))
            ),
            key=lambda r: r["importance"],
            reverse=True,
        )
        return {
            "method": "impurity_based_feature_importance",
            "features": ranked,
            "note": note,
        }

    if algorithm == "logistic_regression":
        if not isinstance(clf, LogisticRegression):
            raise TypeError("Expected LogisticRegression")
        coef = np.asarray(clf.coef_).ravel()
        ranked = sorted(
            (
                {
                    "feature": names[i] if i < len(names) else f"feature_{i}",
                    "coefficient": float(coef[i]),
                    "abs_coefficient": float(abs(coef[i])),
                }
                for i in range(len(coef))
            ),
            key=lambda r: r["abs_coefficient"],
            reverse=True,
        )
        return {
            "method": "logistic_regression_coefficients",
            "intercept": float(clf.intercept_.ravel()[0]),
            "features": ranked,
            "note": note,
        }

    raise ValueError(f"Unknown algorithm for interpretability: {algorithm}")
