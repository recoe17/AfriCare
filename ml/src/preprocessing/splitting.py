"""Deterministic stratified splitting (Phase 4B). No model training."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any

import pandas as pd
from sklearn.model_selection import train_test_split


@dataclass
class SplitResult:
    X_train: pd.DataFrame
    X_val: pd.DataFrame
    X_test: pd.DataFrame
    y_train: pd.Series
    y_val: pd.Series
    y_test: pd.Series
    metadata: dict[str, Any]


def stratified_train_val_test_split(
    X: pd.DataFrame,
    y: pd.Series,
    *,
    test_size: float = 0.20,
    validation_size: float = 0.20,
    random_seed: int = 42,
    shuffle: bool = True,
) -> SplitResult:
    """
    Hold out test_size of all data, then carve validation_size from the remainder.
    Stratified on y. Deterministic given random_seed.
    """
    if len(X) != len(y):
        raise ValueError("X and y length mismatch")
    if y.nunique() < 2:
        raise ValueError("Need at least two classes for stratified split")

    X_train_val, X_test, y_train_val, y_test = train_test_split(
        X,
        y,
        test_size=test_size,
        random_state=random_seed,
        stratify=y,
        shuffle=shuffle,
    )

    # validation_size is fraction of the original remaining train_val portion
    X_train, X_val, y_train, y_val = train_test_split(
        X_train_val,
        y_train_val,
        test_size=validation_size,
        random_state=random_seed,
        stratify=y_train_val,
        shuffle=shuffle,
    )

    metadata = {
        "method": "stratified_holdout",
        "test_size": test_size,
        "validation_size": validation_size,
        "random_seed": random_seed,
        "shuffle": shuffle,
        "n_train": int(len(X_train)),
        "n_val": int(len(X_val)),
        "n_test": int(len(X_test)),
        "class_counts": {
            "train": {str(k): int(v) for k, v in y_train.value_counts().items()},
            "val": {str(k): int(v) for k, v in y_val.value_counts().items()},
            "test": {str(k): int(v) for k, v in y_test.value_counts().items()},
        },
        "subject_id": None,
        "subject_id_note": (
            "No participant/subject identifier is available in this dataset; "
            "row-level stratified split used. Duplicate-row risk documented separately."
        ),
    }
    return SplitResult(
        X_train=X_train,
        X_val=X_val,
        X_test=X_test,
        y_train=y_train,
        y_val=y_val,
        y_test=y_test,
        metadata=metadata,
    )
