"""Model complexity descriptors (read-only; no model changes)."""

from __future__ import annotations

from typing import Any

import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import Pipeline
from sklearn.tree import DecisionTreeClassifier


def describe_model_complexity(pipeline: Pipeline, algorithm: str) -> dict[str, Any]:
    clf = pipeline.named_steps["classifier"]
    if algorithm == "decision_tree":
        if not isinstance(clf, DecisionTreeClassifier):
            raise TypeError("Expected DecisionTreeClassifier")
        tree = clf.tree_
        return {
            "algorithm": "decision_tree",
            "actual_depth": int(tree.max_depth),
            "max_depth_param": int(clf.max_depth) if clf.max_depth is not None else None,
            "n_nodes": int(tree.node_count),
            "n_leaves": int(tree.n_leaves),
            "n_features_in_classifier": int(clf.n_features_in_),
        }

    if algorithm == "logistic_regression":
        if not isinstance(clf, LogisticRegression):
            raise TypeError("Expected LogisticRegression")
        coef = np.asarray(clf.coef_).ravel()
        return {
            "algorithm": "logistic_regression",
            "n_coefficients": int(coef.size),
            "n_nonzero_coefficients": int(np.sum(coef != 0)),
            "n_features_in_classifier": int(clf.n_features_in_),
            "intercept": float(clf.intercept_.ravel()[0]),
        }

    raise ValueError(f"Unknown algorithm for complexity: {algorithm}")
