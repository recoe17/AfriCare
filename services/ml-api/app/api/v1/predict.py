"""Prediction routes — Phase 4G."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Header, HTTPException, Request, Response

from app.core.auth import generate_correlation_id, require_service_auth
from app.core.logging_utils import Timer, log_inference_event
from app.core.rate_limit import enforce_rate_limit
from app.schemas.predict import PredictRequest, PredictResponse
from app.services.predict_service import InferenceError, run_prediction

router = APIRouter(tags=["prediction"])


def _correlation_id(x_correlation_id: str | None) -> str:
    if x_correlation_id:
        cleaned = x_correlation_id.strip()
        if 0 < len(cleaned) <= 64 and ".." not in cleaned:
            return cleaned
    return generate_correlation_id()


@router.post(
    "/predict",
    response_model=PredictResponse,
    summary="Model-estimated risk classification",
    description=(
        "Execute inference for a registered model by immutable model_id. "
        "Returns model-estimated risk/classification — not a clinical diagnosis. "
        "Requires service-to-service authentication. "
        "Clients must not supply thresholds or artifact paths. "
        "CVD models (LR-CVD-001, DT-CVD-001) remain research candidates "
        "(Phase 4E: no clear winner; small held-out test sample)."
    ),
    responses={
        401: {"description": "Missing or invalid service credential"},
        403: {"description": "Model status does not permit inference"},
        404: {"description": "Unknown model_id"},
        422: {"description": "Request or feature validation failure"},
        429: {"description": "Rate limited"},
        503: {"description": "Registry/integrity unavailable"},
    },
    dependencies=[Depends(require_service_auth)],
)
def predict(
    body: PredictRequest,
    request: Request,
    response: Response,
    x_correlation_id: str | None = Header(default=None, alias="X-Correlation-ID"),
) -> PredictResponse:
    enforce_rate_limit(request)
    correlation_id = _correlation_id(x_correlation_id)
    response.headers["X-Correlation-ID"] = correlation_id

    timer = Timer()
    model_id = body.model_id
    algorithm = None
    disease = None
    try:
        result = run_prediction(
            model_id=model_id,
            features=body.features,
            correlation_id=correlation_id,
        )
        result.latency_ms = round(timer.elapsed_ms(), 3)
        algorithm = result.algorithm
        disease = result.disease
        log_inference_event(
            correlation_id=correlation_id,
            model_id=model_id,
            algorithm=algorithm,
            disease=disease,
            success=True,
            latency_ms=result.latency_ms or timer.elapsed_ms(),
        )
        return result
    except InferenceError as exc:
        log_inference_event(
            correlation_id=correlation_id,
            model_id=model_id,
            algorithm=algorithm,
            disease=disease,
            success=False,
            latency_ms=timer.elapsed_ms(),
            error_category=exc.category,
        )
        raise HTTPException(
            status_code=exc.http_status,
            detail={
                "error": exc.category,
                "message": exc.message,
                "correlation_id": correlation_id,
            },
        ) from exc
