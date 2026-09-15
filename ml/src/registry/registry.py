"""Central model registry — resolve models by immutable ID (Phase 4F)."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

from common.config import load_yaml
from common.constants import ALGORITHMS, DISEASE_KEYS
from common.paths import configs_dir, ml_root
from registry.exceptions import (
    RegistryContractError,
    RegistryIntegrityError,
    RegistryNotFoundError,
)
from registry.integrity import verify_artifact
from registry.security import validate_model_id


class ModelRegistry:
    """Filesystem JSON registry for research model artefacts."""

    def __init__(self, registry_path: Path | None = None) -> None:
        cfg = load_yaml(configs_dir() / "registry" / "phase4f.yaml")
        self._registry_path = registry_path or (ml_root() / cfg["registry_path"])
        self._cfg = cfg
        self._data: dict[str, Any] | None = None
        self._index: dict[str, dict[str, Any]] | None = None

    @property
    def registry_path(self) -> Path:
        return self._registry_path

    def reload(self) -> None:
        if not self._registry_path.exists():
            raise RegistryNotFoundError(
                f"Model registry not found: {self._registry_path}. "
                "Run scripts/build_model_registry.py first."
            )
        self._data = json.loads(self._registry_path.read_text(encoding="utf-8"))
        models = self._data.get("models", [])
        self._index = {entry["model_id"]: entry for entry in models}
        if len(self._index) != len(models):
            raise RegistryIntegrityError("Duplicate model_id entries in registry")

    def _ensure_loaded(self) -> dict[str, dict[str, Any]]:
        if self._index is None:
            self.reload()
        assert self._index is not None
        return self._index

    def list_models(self, *, status: str | None = None) -> list[dict[str, Any]]:
        index = self._ensure_loaded()
        entries = list(index.values())
        if status is not None:
            entries = [e for e in entries if e.get("status") == status]
        return sorted(entries, key=lambda e: e["model_id"])

    def get_entry(self, model_id: str) -> dict[str, Any]:
        model_id = validate_model_id(model_id)
        index = self._ensure_loaded()
        if model_id not in index:
            raise RegistryNotFoundError(f"Model not registered: {model_id}")
        return index[model_id]

    def get_metadata(self, model_id: str) -> dict[str, Any]:
        entry = self.get_entry(model_id)
        meta_path = ml_root() / entry["metadata_path"]
        if not meta_path.exists():
            raise RegistryNotFoundError(f"Metadata missing for {model_id}: {meta_path}")
        return json.loads(meta_path.read_text(encoding="utf-8"))

    def get_contract(self, model_id: str) -> dict[str, Any]:
        entry = self.get_entry(model_id)
        contract = dict(entry.get("contract") or {})
        contract["model_id"] = entry["model_id"]
        return contract

    def verify(self, model_id: str) -> bool:
        """Verify registry entry, metadata, and artifact checksum. Fail closed."""
        entry = self.get_entry(model_id)
        self._validate_entry(entry)

        meta_path = ml_root() / entry["metadata_path"]
        artifact_path = ml_root() / entry["artifact_path"]

        if not meta_path.exists():
            raise RegistryNotFoundError(f"Metadata missing: {meta_path}")
        if not artifact_path.exists():
            raise RegistryNotFoundError(f"Artifact missing: {artifact_path}")

        metadata = json.loads(meta_path.read_text(encoding="utf-8"))
        self._validate_metadata_matches(entry, metadata)
        verify_artifact(artifact_path, entry["artifact_sha256"])
        return True

    def verify_all(self) -> list[str]:
        verified: list[str] = []
        for model_id in sorted(self._ensure_loaded()):
            self.verify(model_id)
            verified.append(model_id)
        return verified

    def _validate_entry(self, entry: dict[str, Any]) -> None:
        model_id = entry["model_id"]
        if entry.get("algorithm") not in ALGORITHMS:
            raise RegistryContractError(f"Invalid algorithm for {model_id}")
        if entry.get("disease") not in DISEASE_KEYS:
            raise RegistryContractError(f"Invalid disease for {model_id}")
        status = entry.get("status")
        valid = set(self._cfg.get("valid_statuses", []))
        if status not in valid:
            raise RegistryContractError(f"Invalid status {status!r} for {model_id}")

        eval_path = ml_root() / entry["evaluation_report"]
        if not eval_path.exists():
            raise RegistryNotFoundError(
                f"Phase 4E evaluation report missing for {model_id}: {eval_path}"
            )

        # Registry paths must stay under ml_root.
        for key in ("artifact_path", "metadata_path"):
            rel = entry[key]
            resolved = (ml_root() / rel).resolve()
            if ml_root().resolve() not in resolved.parents and resolved != ml_root().resolve():
                raise RegistryIntegrityError(f"Registry path escapes ml root: {rel}")

    def _validate_metadata_matches(
        self,
        entry: dict[str, Any],
        metadata: dict[str, Any],
    ) -> None:
        model_id = entry["model_id"]
        if metadata.get("disease") and metadata["disease"] != entry["disease"]:
            raise RegistryContractError(
                f"Metadata disease mismatch for {model_id}: "
                f"{metadata['disease']} != {entry['disease']}"
            )
        if metadata.get("algorithm") and metadata["algorithm"] != entry["algorithm"]:
            raise RegistryContractError(
                f"Metadata algorithm mismatch for {model_id}"
            )
        meta_schema = metadata.get("feature_schema_version")
        if meta_schema and meta_schema != entry["feature_schema_version"]:
            raise RegistryContractError(
                f"Feature schema mismatch for {model_id}: metadata={meta_schema}"
            )
        meta_prep = metadata.get("preprocessing_version") or (
            (metadata.get("preprocessing") or {}).get("version")
        )
        if meta_prep and meta_prep != entry["preprocessing_version"]:
            raise RegistryContractError(
                f"Preprocessing version mismatch for {model_id}: metadata={meta_prep}"
            )

        stored_id = metadata.get("model_id") or metadata.get("experiment_id")
        if stored_id and stored_id != model_id and entry["algorithm"] == "decision_tree":
            raise RegistryContractError(
                f"Metadata model_id mismatch for {model_id}: {stored_id}"
            )


_default_registry: ModelRegistry | None = None


def get_registry() -> ModelRegistry:
    global _default_registry
    if _default_registry is None:
        _default_registry = ModelRegistry()
    return _default_registry
