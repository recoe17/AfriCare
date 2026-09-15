"""Load Phase 4B prepared dataset splits without altering contracts."""

from __future__ import annotations

import json
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import pandas as pd

from common.paths import data_dir


class DatasetContractError(ValueError):
    """Raised when Phase 4B processed artefacts are missing or inconsistent."""


@dataclass
class PreparedDiseaseData:
    disease: str
    manifest: dict[str, Any]
    X_train: pd.DataFrame
    y_train: pd.Series
    X_val: pd.DataFrame
    y_val: pd.Series
    # Test frames are loaded only when explicitly requested (Phase 4E).
    X_test: pd.DataFrame | None = None
    y_test: pd.Series | None = None

    @property
    def numeric_features(self) -> list[str]:
        return list(self.manifest["features"]["numeric"])

    @property
    def categorical_features(self) -> list[str]:
        return list(self.manifest["features"]["categorical"])

    @property
    def research_features(self) -> list[str]:
        return list(self.manifest["features"]["research"])


def processed_disease_dir(disease: str) -> Path:
    return data_dir("processed") / disease


def load_manifest(disease: str) -> dict[str, Any]:
    path = processed_disease_dir(disease) / "manifest.json"
    if not path.exists():
        raise DatasetContractError(
            f"Missing Phase 4B manifest for {disease}: {path}. "
            "Run scripts/prepare_datasets.py first."
        )
    return json.loads(path.read_text(encoding="utf-8"))


def _read_xy(directory: Path, split: str) -> tuple[pd.DataFrame, pd.Series]:
    x_path = directory / f"X_{split}.csv"
    y_path = directory / f"y_{split}.csv"
    if not x_path.exists() or not y_path.exists():
        raise DatasetContractError(
            f"Missing Phase 4B split files for '{split}' in {directory}"
        )
    X = pd.read_csv(x_path)
    y_frame = pd.read_csv(y_path)
    if "target" in y_frame.columns:
        y = y_frame["target"]
    else:
        y = y_frame.iloc[:, 0]
    y = y.astype(int)
    y.name = "target"
    if len(X) != len(y):
        raise DatasetContractError(
            f"Row mismatch for {directory.name} {split}: X={len(X)} y={len(y)}"
        )
    return X, y


def load_prepared_disease(
    disease: str,
    *,
    include_test: bool = False,
) -> PreparedDiseaseData:
    """
    Load prepared train/validation splits.

    include_test must remain False for Phase 4C modelling.
    """
    directory = processed_disease_dir(disease)
    if not directory.exists():
        raise DatasetContractError(
            f"Missing processed directory for {disease}: {directory}"
        )
    manifest = load_manifest(disease)
    if manifest.get("disease") != disease:
        raise DatasetContractError(
            f"Manifest disease mismatch: expected {disease}, got {manifest.get('disease')}"
        )

    X_train, y_train = _read_xy(directory, "train")
    X_val, y_val = _read_xy(directory, "val")

    expected = set(manifest["features"]["research"])
    actual = set(X_train.columns)
    if actual != expected:
        raise DatasetContractError(
            f"Feature contract mismatch for {disease}. "
            f"missing={sorted(expected - actual)} unexpected={sorted(actual - expected)}"
        )

    X_test = y_test = None
    if include_test:
        X_test, y_test = _read_xy(directory, "test")

    return PreparedDiseaseData(
        disease=disease,
        manifest=manifest,
        X_train=X_train,
        y_train=y_train,
        X_val=X_val,
        y_val=y_val,
        X_test=X_test,
        y_test=y_test,
    )


def assert_test_split_unused(report: dict[str, Any]) -> None:
    metrics = report.get("metrics", {})
    if "test" in metrics:
        raise DatasetContractError(
            "Phase 4C must not compute or store test-set metrics (reserved for Phase 4E)."
        )
