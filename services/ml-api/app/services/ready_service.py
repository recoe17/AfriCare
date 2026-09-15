"""Readiness checks for the ML API (registry accessible; no inference)."""

from __future__ import annotations

from app.core.config import get_settings
from app.core.ml_path import ensure_ml_research_path
from app.schemas.predict import ReadyResponse


def get_ready_status() -> ReadyResponse:
    settings = get_settings()
    try:
        ensure_ml_research_path(settings.africare_ml_root)
        from common import paths as common_paths  # noqa: WPS433

        ml_root = settings.africare_ml_root
        common_paths.ml_root = lambda: __import__("pathlib").Path(ml_root)  # type: ignore[method-assign]

        from registry.registry import ModelRegistry  # noqa: WPS433

        registry = ModelRegistry()
        registry.reload()
        models = registry.list_models()
        return ReadyResponse(
            status="ready",
            service=settings.service_name,
            version=settings.service_version,
            registry_accessible=True,
            models_registered=len(models),
            message="Registry accessible. Models available for authenticated inference.",
        )
    except Exception:  # noqa: BLE001
        return ReadyResponse(
            status="not_ready",
            service=settings.service_name,
            version=settings.service_version,
            registry_accessible=False,
            models_registered=0,
            message="Model registry is not accessible.",
        )
