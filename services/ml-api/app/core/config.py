"""Application settings for the AfriCare ML API (Phase 4G)."""

from functools import lru_cache
from pathlib import Path

from pydantic import Field, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


def _default_ml_root() -> str:
    # services/ml-api/app/core/config.py → repo/ml
    return str(Path(__file__).resolve().parents[4] / "ml")


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(".env", "../../.env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    service_name: str = "africare-ml-api"
    service_version: str = "0.1.0-phase-4g"
    ml_api_host: str = "0.0.0.0"
    ml_api_port: int = 8000

    # Service-to-service auth (internal). Never commit real secrets.
    ml_api_service_token: str = "replace-with-a-long-random-service-token"
    ml_service_api_key: str | None = None

    africare_ml_root: str = Field(default_factory=_default_ml_root)

    # Process-local rate limit (not distributed).
    rate_limit_enabled: bool = True
    rate_limit_requests: int = 120
    rate_limit_window_seconds: int = 60

    max_feature_count: int = 64
    max_categorical_string_length: int = 64
    max_request_body_bytes: int = 32_768

    @property
    def service_token(self) -> str:
        """Preferred credential: ML_SERVICE_API_KEY if set, else ML_API_SERVICE_TOKEN."""
        if self.ml_service_api_key:
            return self.ml_service_api_key
        return self.ml_api_service_token


@lru_cache
def get_settings() -> Settings:
    return Settings()
