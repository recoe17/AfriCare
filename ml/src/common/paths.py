"""Filesystem helpers for the AfriCare ML research tree."""

from __future__ import annotations

from pathlib import Path


def ml_root() -> Path:
    """Return the absolute path to the `ml/` directory."""
    return Path(__file__).resolve().parents[2]


def repo_root() -> Path:
    """Return the AfriCare repository root."""
    return ml_root().parent


def configs_dir() -> Path:
    return ml_root() / "configs"


def data_dir(kind: str = "raw") -> Path:
    """kind: raw | interim | processed | external"""
    path = ml_root() / "data" / kind
    path.mkdir(parents=True, exist_ok=True)
    return path


def models_dir() -> Path:
    path = ml_root() / "models"
    path.mkdir(parents=True, exist_ok=True)
    return path


def reports_dir() -> Path:
    path = ml_root() / "reports"
    path.mkdir(parents=True, exist_ok=True)
    return path
