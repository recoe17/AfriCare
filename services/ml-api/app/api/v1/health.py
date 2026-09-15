"""Versioned HTTP routes for the ML API."""

from fastapi import APIRouter

from app.schemas.health import HealthResponse
from app.services.health_service import get_ml_health

router = APIRouter(tags=["health"])


@router.get("/health", response_model=HealthResponse)
def health() -> HealthResponse:
    """Return ML service health. Phase 0 only — no model loading required."""
    return get_ml_health()
