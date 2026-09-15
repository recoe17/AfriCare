"""Health service for the ML API."""

from app.core.config import get_settings
from app.schemas.health import HealthResponse


def get_ml_health() -> HealthResponse:
    settings = get_settings()
    return HealthResponse.ok(service=settings.service_name, version=settings.service_version)
