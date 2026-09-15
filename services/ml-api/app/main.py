"""AfriCare ML API — FastAPI entrypoint (Phase 4G: health + predict)."""

from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.api.v1.health import router as health_router
from app.api.v1.predict import router as predict_router
from app.api.v1.ready import router as ready_router
from app.core.config import get_settings
from app.core.ml_path import ensure_ml_research_path

settings = get_settings()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    ensure_ml_research_path(settings.africare_ml_root)
    yield


app = FastAPI(
    title="AfriCare ML API",
    description=(
        "Machine-learning inference service for AfriCare. "
        "Provides model-estimated risk/classification via registered models "
        "(Phase 4F registry). Not a clinical diagnosis engine. "
        "Requires service-to-service authentication for prediction. "
        "CVD models remain research candidates (Phase 4E: no clear winner)."
    ),
    version=settings.service_version,
    lifespan=lifespan,
)

app.include_router(health_router, prefix="/ml/v1")
app.include_router(ready_router, prefix="/ml/v1")
app.include_router(predict_router, prefix="/ml/v1")


@app.middleware("http")
async def limit_request_body(request: Request, call_next):
    if request.method in {"POST", "PUT", "PATCH"}:
        body = await request.body()
        if len(body) > settings.max_request_body_bytes:
            return JSONResponse(
                status_code=413,
                content={
                    "detail": {
                        "error": "payload_too_large",
                        "message": "Request body exceeds allowed size.",
                    }
                },
            )

        async def receive():
            return {"type": "http.request", "body": body, "more_body": False}

        request = Request(request.scope, receive)
    return await call_next(request)


@app.exception_handler(StarletteHTTPException)
async def http_exception_handler(request: Request, exc: StarletteHTTPException):
    detail = exc.detail
    if isinstance(detail, dict):
        body = {"detail": detail}
    else:
        body = {"detail": {"error": "http_error", "message": str(detail)}}
    return JSONResponse(status_code=exc.status_code, content=body)


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    return JSONResponse(
        status_code=422,
        content={
            "detail": {
                "error": "validation_error",
                "message": "Request validation failed.",
                "issues": [
                    {"loc": list(err.get("loc", [])), "msg": err.get("msg")}
                    for err in exc.errors()
                ],
            }
        },
    )


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception):
    return JSONResponse(
        status_code=500,
        content={
            "detail": {
                "error": "internal_error",
                "message": "An unexpected error occurred.",
            }
        },
    )


@app.get("/")
def root() -> dict[str, str]:
    return {
        "service": settings.service_name,
        "message": (
            "AfriCare ML API. "
            "GET /ml/v1/health, GET /ml/v1/ready, POST /ml/v1/predict."
        ),
    }
