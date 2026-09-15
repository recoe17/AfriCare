"""Model registry — Phase 4F versioning & persistence (no HTTP inference)."""

from registry.build import build_model_registry
from registry.exceptions import (
    RegistryContractError,
    RegistryError,
    RegistryIntegrityError,
    RegistryNotFoundError,
    RegistrySecurityError,
)
from registry.integrity import sha256_file, verify_artifact
from registry.loader import LoadedModel, ModelLoader, make_validation_fixture, round_trip_predict
from registry.registry import ModelRegistry, get_registry

__all__ = [
    "LoadedModel",
    "ModelLoader",
    "ModelRegistry",
    "RegistryContractError",
    "RegistryError",
    "RegistryIntegrityError",
    "RegistryNotFoundError",
    "RegistrySecurityError",
    "build_model_registry",
    "get_registry",
    "make_validation_fixture",
    "round_trip_predict",
    "sha256_file",
    "verify_artifact",
]
