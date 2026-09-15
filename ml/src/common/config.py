"""Config loading for Phase 4A research foundation."""

from __future__ import annotations

from pathlib import Path
from typing import Any

import yaml

from .paths import configs_dir


def load_yaml(path: Path) -> dict[str, Any]:
    with path.open("r", encoding="utf-8") as handle:
        data = yaml.safe_load(handle)
    if not isinstance(data, dict):
        raise ValueError(f"Expected mapping in {path}, got {type(data)!r}")
    return data


def load_experiment_defaults() -> dict[str, Any]:
    return load_yaml(configs_dir() / "experiment.defaults.yaml")


def load_disease_config(disease_key: str) -> dict[str, Any]:
    path = configs_dir() / "diseases" / f"{disease_key}.yaml"
    if not path.exists():
        raise FileNotFoundError(f"Missing disease config: {path}")
    return load_yaml(path)


def load_feature_schema(relative_or_name: str) -> dict[str, Any]:
    """
    Accept either a path relative to ml/ (e.g. configs/feature_schemas/...)
    or a bare schema filename under configs/feature_schemas/.
    """
    candidate = configs_dir().parent / relative_or_name
    if not candidate.exists():
        candidate = configs_dir() / "feature_schemas" / relative_or_name
    if not candidate.exists():
        raise FileNotFoundError(f"Missing feature schema: {relative_or_name}")
    return load_yaml(candidate)


def list_disease_keys() -> list[str]:
    disease_dir = configs_dir() / "diseases"
    return sorted(p.stem for p in disease_dir.glob("*.yaml"))
