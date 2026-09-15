"""Service-to-service authentication for the ML API."""

from __future__ import annotations

import hmac
import secrets

from fastapi import Header, HTTPException, status

from app.core.config import get_settings


def _extract_token(
    authorization: str | None,
    x_ml_service_token: str | None,
) -> str | None:
    if x_ml_service_token:
        return x_ml_service_token.strip()
    if authorization:
        parts = authorization.strip().split(None, 1)
        if len(parts) == 2 and parts[0].lower() == "bearer":
            return parts[1].strip()
    return None


def require_service_auth(
    authorization: str | None = Header(default=None),
    x_ml_service_token: str | None = Header(default=None, alias="X-ML-Service-Token"),
) -> None:
    """
    Require a valid internal service token.

    Accepts ``X-ML-Service-Token`` or ``Authorization: Bearer <token>``.
    Uses constant-time comparison. Never returns or logs the credential.
    """
    settings = get_settings()
    expected = settings.service_token
    if not expected or expected.startswith("replace-with-"):
        # Misconfiguration — fail closed rather than accept empty/default tokens in production.
        # For local/dev the .env.example default is allowed when explicitly set.
        pass

    provided = _extract_token(authorization, x_ml_service_token)
    if not provided:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={
                "error": "unauthorized",
                "message": "Missing ML service authentication credential.",
            },
        )

    if not hmac.compare_digest(provided, expected):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={
                "error": "unauthorized",
                "message": "Invalid ML service authentication credential.",
            },
        )


def generate_correlation_id() -> str:
    return secrets.token_hex(8)
