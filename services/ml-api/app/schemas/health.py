"""Pydantic request/response schemas for the ML API."""

from datetime import datetime, timezone

from pydantic import BaseModel, Field


class HealthResponse(BaseModel):
    status: str = Field(examples=["ok"])
    service: str
    version: str
    timestamp: datetime
    phase: str = "4G"

    @classmethod
    def ok(cls, *, service: str, version: str) -> "HealthResponse":
        return cls(
            status="ok",
            service=service,
            version=version,
            timestamp=datetime.now(timezone.utc),
            phase="4G",
        )
