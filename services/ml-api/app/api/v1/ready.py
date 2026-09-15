"""Readiness route — Phase 4G."""

from __future__ import annotations

from fastapi import APIRouter

from app.schemas.predict import ReadyResponse
from app.services.ready_service import get_ready_status

router = APIRouter(tags=["health"])


@router.get(
    "/ready",
    response_model=ReadyResponse,
    summary="Readiness probe",
    description=(
        "Reports whether the model registry is accessible. "
        "Does not run inference or expose artifact paths."
    ),
)
def ready() -> ReadyResponse:
    return get_ready_status()
