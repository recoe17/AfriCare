"""Artifact integrity verification (SHA-256)."""

from __future__ import annotations

import hashlib
from pathlib import Path

from registry.exceptions import RegistryIntegrityError


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def verify_artifact(path: Path, expected_sha256: str) -> bool:
    """Return True when checksum matches; raise on mismatch."""
    if not path.exists():
        raise RegistryIntegrityError(f"Artifact not found: {path}")
    actual = sha256_file(path)
    if actual != expected_sha256:
        raise RegistryIntegrityError(
            f"Checksum mismatch for {path}: expected {expected_sha256}, got {actual}"
        )
    return True
