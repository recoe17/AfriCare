"""Preprocessing pipeline builders (Phase 4B).

Defines sklearn ColumnTransformer / Pipeline structures for future LR and DT.
Does NOT attach or train a classifier.
"""

from __future__ import annotations

from typing import Any

from sklearn.compose import ColumnTransformer
from sklearn.impute import SimpleImputer
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler


def build_numeric_pipeline(*, scale: bool) -> Pipeline:
    steps: list[tuple[str, Any]] = [
        ("imputer", SimpleImputer(strategy="median")),
    ]
    if scale:
        steps.append(("scaler", StandardScaler()))
    return Pipeline(steps)


def build_categorical_pipeline() -> Pipeline:
    return Pipeline(
        steps=[
            ("imputer", SimpleImputer(strategy="most_frequent")),
            (
                "encoder",
                OneHotEncoder(handle_unknown="ignore", sparse_output=False),
            ),
        ]
    )


def build_feature_preprocessor(
    *,
    numeric_features: list[str],
    categorical_features: list[str],
    scale_numeric: bool,
) -> ColumnTransformer:
    """
    scale_numeric=True  → intended for Logistic Regression
    scale_numeric=False → intended for Decision Tree
    """
    transformers = []
    if numeric_features:
        transformers.append(
            ("num", build_numeric_pipeline(scale=scale_numeric), numeric_features)
        )
    if categorical_features:
        transformers.append(
            ("cat", build_categorical_pipeline(), categorical_features)
        )
    return ColumnTransformer(transformers=transformers, remainder="drop")


def describe_preprocessor_policy() -> dict[str, Any]:
    return {
        "version": "phase4b-0.1.0",
        "numeric_imputation": "median (fit on training split only in Phase 4C/4D)",
        "categorical_imputation": "most_frequent (fit on training split only)",
        "categorical_encoding": "one-hot with handle_unknown=ignore",
        "logistic_regression_scaling": "StandardScaler on numeric features",
        "decision_tree_scaling": "not required; scaler omitted",
        "phase_4b_note": (
            "Pipelines are constructed and may be fit_transform'd on split data "
            "for schema validation only — no classifier is trained."
        ),
    }
