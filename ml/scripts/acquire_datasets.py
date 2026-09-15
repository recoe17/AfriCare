#!/usr/bin/env python3
"""Acquire Phase 4B research datasets into ml/data/raw/ (immutable after write).

Usage (from ml/):
  source .venv/bin/activate
  PYTHONPATH=src python scripts/acquire_datasets.py
"""

from __future__ import annotations

import hashlib
import json
import sys
from datetime import date, datetime, timezone
from pathlib import Path

import pandas as pd
import requests

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "data" / "raw"
META = RAW / "_acquisition"


def sha256_bytes(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def acquire_diabetes() -> None:
    from ucimlrepo import fetch_ucirepo

    ds = fetch_ucirepo(id=891)
    frame = pd.concat([ds.data.features, ds.data.targets], axis=1)
    out = RAW / "cdc_diabetes_health_indicators.csv"
    if out.exists():
        print(f"SKIP existing {out} (raw is immutable; delete manually to re-acquire)")
        return
    frame.to_csv(out, index=False)
    meta = {
        "dataset_id": "cdc_diabetes_health_indicators_brfss2015",
        "source": "UCI Machine Learning Repository dataset 891",
        "url": "https://archive.ics.uci.edu/dataset/891/cdc+diabetes+health+indicators",
        "doi": "10.24432/C53919",
        "access_date": date.today().isoformat(),
        "acquired_at_utc": datetime.now(timezone.utc).isoformat(),
        "filename": out.name,
        "sha256": sha256_bytes(out.read_bytes()),
        "n_rows": int(frame.shape[0]),
        "n_cols": int(frame.shape[1]),
        "columns": list(frame.columns),
        "license": "CC BY 4.0",
    }
    META.mkdir(parents=True, exist_ok=True)
    (META / "cdc_diabetes_health_indicators.json").write_text(
        json.dumps(meta, indent=2) + "\n", encoding="utf-8"
    )
    print(f"Wrote {out} rows={meta['n_rows']} sha256={meta['sha256'][:16]}...")


def acquire_cleveland() -> None:
    url = (
        "https://archive.ics.uci.edu/ml/machine-learning-databases/"
        "heart-disease/processed.cleveland.data"
    )
    out = RAW / "processed.cleveland.data"
    if out.exists():
        print(f"SKIP existing {out} (raw is immutable; delete manually to re-acquire)")
        return
    response = requests.get(url, timeout=60)
    response.raise_for_status()
    out.write_bytes(response.content)
    cols = [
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
    frame = pd.read_csv(out, header=None, names=cols, na_values="?")
    meta = {
        "dataset_id": "uci_heart_disease_cleveland",
        "source": "UCI Machine Learning Repository dataset 45 — processed Cleveland",
        "url": url,
        "parent_page": "https://archive.ics.uci.edu/dataset/45/heart+disease",
        "access_date": date.today().isoformat(),
        "acquired_at_utc": datetime.now(timezone.utc).isoformat(),
        "filename": out.name,
        "sha256": sha256_bytes(response.content),
        "n_rows": int(frame.shape[0]),
        "n_cols": int(frame.shape[1]),
        "columns": cols,
        "license": "CC BY 4.0",
    }
    META.mkdir(parents=True, exist_ok=True)
    (META / "uci_heart_disease_cleveland.json").write_text(
        json.dumps(meta, indent=2) + "\n", encoding="utf-8"
    )
    print(f"Wrote {out} rows={meta['n_rows']} sha256={meta['sha256'][:16]}...")


def main() -> int:
    RAW.mkdir(parents=True, exist_ok=True)
    acquire_diabetes()
    acquire_cleveland()
    print(
        "Hypertension uses the same BRFSS indicators file as diabetes "
        "(HighBP target) — no separate download."
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
