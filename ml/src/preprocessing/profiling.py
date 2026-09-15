"""Dataset profiling utilities (Phase 4B). No model training."""

from __future__ import annotations

from typing import Any

import numpy as np
import pandas as pd


def profile_dataframe(
    frame: pd.DataFrame,
    *,
    target_column: str | None = None,
    feature_columns: list[str] | None = None,
) -> dict[str, Any]:
    features = feature_columns or [c for c in frame.columns if c != target_column]
    structural = {
        "n_observations": int(frame.shape[0]),
        "n_features": len(features),
        "target_column": target_column,
        "feature_names": features,
        "dtypes": {c: str(frame[c].dtype) for c in frame.columns},
    }

    missing = {}
    for col in frame.columns:
        count = int(frame[col].isna().sum())
        missing[col] = {
            "count": count,
            "pct": float(count / len(frame) * 100) if len(frame) else 0.0,
        }

    constant_cols: list[str] = []
    near_constant_cols: list[str] = []
    for col in features:
        if col not in frame.columns:
            continue
        nunique = int(frame[col].nunique(dropna=True))
        if nunique <= 1:
            constant_cols.append(col)
            continue
        vc = frame[col].value_counts(normalize=True, dropna=True)
        if len(vc) and float(vc.iloc[0]) >= 0.99:
            near_constant_cols.append(col)

    quality = {
        "missing": missing,
        "duplicate_rows": int(frame.duplicated().sum()),
        "constant_columns": constant_cols,
        "near_constant_columns": near_constant_cols,
    }

    target_profile: dict[str, Any] | None = None
    if target_column and target_column in frame.columns:
        counts = {str(k): int(v) for k, v in frame[target_column].value_counts(dropna=False).items()}
        total = sum(counts.values()) or 1
        pcts = {k: float(v / total * 100) for k, v in counts.items()}
        pos = int(frame[target_column].eq(1).sum())
        neg = int(frame[target_column].eq(0).sum())
        minority = min(pos, neg)
        majority = max(pos, neg)
        ratio = float(majority / minority) if minority else None
        target_profile = {
            "class_counts": counts,
            "class_percentages": pcts,
            "positive_count": pos,
            "negative_count": neg,
            "minority_pct": float(minority / (pos + neg) * 100) if (pos + neg) else None,
            "majority_pct": float(majority / (pos + neg) * 100) if (pos + neg) else None,
            "imbalance_ratio_majority_over_minority": ratio,
            "substantially_imbalanced": bool(ratio is not None and ratio >= 3.0),
        }

    numerical: dict[str, Any] = {}
    for col in features:
        if col not in frame.columns:
            continue
        series = frame[col]
        if pd.api.types.is_numeric_dtype(series):
            numerical[col] = {
                "min": _safe_float(series.min()),
                "max": _safe_float(series.max()),
                "mean": _safe_float(series.mean()),
                "median": _safe_float(series.median()),
                "std": _safe_float(series.std()),
            }

    return {
        "structural": structural,
        "quality": quality,
        "target": target_profile,
        "numerical": numerical,
    }


def _safe_float(value: Any) -> float | None:
    if value is None or (isinstance(value, float) and np.isnan(value)):
        return None
    try:
        return float(value)
    except (TypeError, ValueError):
        return None
