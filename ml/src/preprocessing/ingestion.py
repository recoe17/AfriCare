"""Dataset ingestion — load and structurally validate raw files (Phase 4B)."""

from __future__ import annotations

import hashlib
import json
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

import pandas as pd

from common.paths import data_dir, ml_root


class IngestionError(ValueError):
    """Raised when raw data fails structural validation."""


@dataclass
class IngestionReport:
    dataset_id: str
    source_path: str
    n_rows: int
    n_cols: int
    columns: list[str]
    dtypes: dict[str, str]
    missing_counts: dict[str, int]
    duplicate_rows: int
    sha256: str | None = None
    notes: list[str] = field(default_factory=list)

    def to_dict(self) -> dict[str, Any]:
        return {
            "dataset_id": self.dataset_id,
            "source_path": self.source_path,
            "n_rows": self.n_rows,
            "n_cols": self.n_cols,
            "columns": self.columns,
            "dtypes": self.dtypes,
            "missing_counts": self.missing_counts,
            "duplicate_rows": self.duplicate_rows,
            "sha256": self.sha256,
            "notes": self.notes,
        }


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def load_acquisition_meta(dataset_id: str) -> dict[str, Any] | None:
    path = data_dir("raw") / "_acquisition" / f"{dataset_id}.json"
    # Also try known filenames
    aliases = {
        "cdc_diabetes_health_indicators_brfss2015": "cdc_diabetes_health_indicators.json",
        "uci_heart_disease_cleveland": "uci_heart_disease_cleveland.json",
        "brfss2015_highbp_candidate": "cdc_diabetes_health_indicators.json",
    }
    name = aliases.get(dataset_id, f"{dataset_id}.json")
    path = data_dir("raw") / "_acquisition" / name
    if not path.exists():
        return None
    return json.loads(path.read_text(encoding="utf-8"))


def _build_report(
    dataset_id: str,
    path: Path,
    frame: pd.DataFrame,
    notes: list[str] | None = None,
) -> IngestionReport:
    missing = {c: int(frame[c].isna().sum()) for c in frame.columns}
    return IngestionReport(
        dataset_id=dataset_id,
        source_path=str(path.relative_to(ml_root()) if path.is_relative_to(ml_root()) else path),
        n_rows=int(frame.shape[0]),
        n_cols=int(frame.shape[1]),
        columns=list(frame.columns),
        dtypes={c: str(frame[c].dtype) for c in frame.columns},
        missing_counts=missing,
        duplicate_rows=int(frame.duplicated().sum()),
        sha256=sha256_file(path) if path.exists() else None,
        notes=notes or [],
    )


def require_columns(frame: pd.DataFrame, required: list[str], dataset_id: str) -> None:
    missing = [c for c in required if c not in frame.columns]
    if missing:
        raise IngestionError(
            f"{dataset_id}: missing required columns: {missing}. "
            f"Found: {list(frame.columns)}"
        )


# --- Diabetes / BRFSS indicators ---

DIABETES_BINARY_FEATURES = [
    "HighBP",
    "HighChol",
    "CholCheck",
    "BMI",
    "Smoker",
    "Stroke",
    "HeartDiseaseorAttack",
    "PhysActivity",
    "Fruits",
    "Veggies",
    "HvyAlcoholConsump",
    "AnyHealthcare",
    "NoDocbcCost",
    "GenHlth",
    "MentHlth",
    "PhysHlth",
    "DiffWalk",
    "Sex",
    "Age",
    "Education",
    "Income",
]

DIABETES_REQUIRED = ["Diabetes_binary", *DIABETES_BINARY_FEATURES]


def load_diabetes_raw(path: Path | None = None) -> tuple[pd.DataFrame, IngestionReport]:
    path = path or (data_dir("raw") / "cdc_diabetes_health_indicators.csv")
    if not path.exists():
        raise IngestionError(
            f"Diabetes raw file not found: {path}. Run acquisition script first."
        )
    frame = pd.read_csv(path)
    # Support UCI packaging that exposes Diabetes_012 instead of Diabetes_binary
    if "Diabetes_binary" not in frame.columns and "Diabetes_012" in frame.columns:
        # Documented transform applied later in targets; keep interim column for validation
        frame = frame.copy()
        frame["Diabetes_binary"] = (frame["Diabetes_012"] > 0).astype(int)
        notes = [
            "Derived Diabetes_binary from Diabetes_012 (>0 => 1) during ingestion "
            "because binary column was absent in raw file."
        ]
    else:
        notes = []
    require_columns(frame, DIABETES_REQUIRED, "cdc_diabetes_health_indicators_brfss2015")
    report = _build_report(
        "cdc_diabetes_health_indicators_brfss2015", path, frame, notes=notes
    )
    return frame, report


def load_hypertension_raw(path: Path | None = None) -> tuple[pd.DataFrame, IngestionReport]:
    """Hypertension uses the same BRFSS indicators file; target is HighBP."""
    frame, base = load_diabetes_raw(path)
    require_columns(frame, ["HighBP", *DIABETES_BINARY_FEATURES], "brfss2015_highbp_candidate")
    # HighBP is target — features exclude it later
    report = IngestionReport(
        dataset_id="brfss2015_highbp_candidate",
        source_path=base.source_path,
        n_rows=base.n_rows,
        n_cols=base.n_cols,
        columns=base.columns,
        dtypes=base.dtypes,
        missing_counts=base.missing_counts,
        duplicate_rows=base.duplicate_rows,
        sha256=base.sha256,
        notes=base.notes
        + [
            "Hypertension research uses HighBP as target from the same BRFSS indicators file.",
            "Not a separate download.",
        ],
    )
    return frame, report


# --- Cleveland CVD ---

CLEVELAND_COLUMNS = [
    "age",
    "sex",
    "cp",
    "trestbps",
    "chol",
    "fbs",
    "restecg",
    "thalach",
    "exang",
    "oldpeak",
    "slope",
    "ca",
    "thal",
    "num",
]


def load_cleveland_raw(path: Path | None = None) -> tuple[pd.DataFrame, IngestionReport]:
    path = path or (data_dir("raw") / "processed.cleveland.data")
    if not path.exists():
        raise IngestionError(
            f"Cleveland raw file not found: {path}. Run acquisition script first."
        )
    frame = pd.read_csv(path, header=None, names=CLEVELAND_COLUMNS, na_values="?")
    require_columns(frame, CLEVELAND_COLUMNS, "uci_heart_disease_cleveland")
    report = _build_report(
        "uci_heart_disease_cleveland",
        path,
        frame,
        notes=["Missing values encoded as '?' in source were parsed as NaN."],
    )
    return frame, report
