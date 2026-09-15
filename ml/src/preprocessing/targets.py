"""Target preparation for approved disease experiments (Phase 4B)."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any

import pandas as pd


@dataclass
class TargetResult:
    y: pd.Series
    definition: dict[str, Any]
    dropped_rows: int


def prepare_diabetes_target(frame: pd.DataFrame) -> TargetResult:
    """
    Diabetes_binary from CDC Diabetes Health Indicators:
      0 = no diabetes
      1 = prediabetes or diabetes (survey-coded)

    This is a diabetes-related classification target for model-estimated risk
    research — not an AfriCare clinical diagnosis.
    """
    if "Diabetes_binary" not in frame.columns:
        raise ValueError("Diabetes_binary column required")
    series = frame["Diabetes_binary"].copy()
    before = len(series)
    valid = series.isin([0, 1])
    dropped = int((~valid).sum())
    y = series.loc[valid].astype(int)
    y.name = "target"
    return TargetResult(
        y=y,
        definition={
            "schema_id": "diabetes_binary_v1",
            "source_column": "Diabetes_binary",
            "positive_class": 1,
            "negative_class": 0,
            "positive_meaning": "prediabetes or diabetes (survey-coded)",
            "negative_meaning": "no diabetes (survey-coded)",
            "unknown_handling": "rows with values outside {0,1} dropped",
            "dropped_rows": dropped,
            "terminology": "diabetes-related classification target",
            "not_a_clinical_diagnosis": True,
        },
        dropped_rows=dropped,
    )


def prepare_hypertension_target(frame: pd.DataFrame) -> TargetResult:
    """
    HighBP from BRFSS indicators:
      0 = no high BP (coded)
      1 = high BP (coded)

    Survey-coded hypertension-related status — not clinic-confirmed hypertension
    and not AfriCare VitalSign thresholds.
    """
    if "HighBP" not in frame.columns:
        raise ValueError("HighBP column required")
    series = frame["HighBP"].copy()
    valid = series.isin([0, 1])
    dropped = int((~valid).sum())
    y = series.loc[valid].astype(int)
    y.name = "target"
    return TargetResult(
        y=y,
        definition={
            "schema_id": "hypertension_highbp_v1",
            "source_column": "HighBP",
            "positive_class": 1,
            "negative_class": 0,
            "positive_meaning": "high BP (BRFSS/survey-coded)",
            "negative_meaning": "no high BP (BRFSS/survey-coded)",
            "unknown_handling": "rows with values outside {0,1} dropped",
            "dropped_rows": dropped,
            "terminology": "hypertension-related survey classification target",
            "not_a_clinical_diagnosis": True,
        },
        dropped_rows=dropped,
    )


def prepare_cvd_target(frame: pd.DataFrame) -> TargetResult:
    """
    UCI Cleveland `num` (0–4) → binary:
      0 = absence (num == 0)
      1 = presence (num > 0)

    Angiographic disease-status derived classification target for research —
    not an AfriCare diagnosis.
    """
    if "num" not in frame.columns:
        raise ValueError("num column required")
    series = frame["num"].copy()
    # Drop missing targets if any
    valid = series.notna()
    dropped = int((~valid).sum())
    y = (series.loc[valid].astype(float) > 0).astype(int)
    y.name = "target"
    return TargetResult(
        y=y,
        definition={
            "schema_id": "cvd_num_binary_v1",
            "source_column": "num",
            "positive_rule": "num > 0",
            "negative_rule": "num == 0",
            "positive_class": 1,
            "negative_class": 0,
            "positive_meaning": "angiographic disease present (original num in 1-4)",
            "negative_meaning": "angiographic disease absent (original num == 0)",
            "unknown_handling": "rows with missing num dropped",
            "dropped_rows": dropped,
            "terminology": "cardiovascular disease-related classification target",
            "not_a_clinical_diagnosis": True,
        },
        dropped_rows=dropped,
    )
