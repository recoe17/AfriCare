"""Shared constants for AfriCare ML research (Phase 4A)."""

from __future__ import annotations

DISCLAIMER_CODE = "DECISION_SUPPORT_NOT_DIAGNOSIS"

ALLOWED_OUTPUT_PHRASES = (
    "model-estimated risk",
    "predicted risk probability",
    "risk classification",
    "decision support",
)

FORBIDDEN_OUTPUT_PHRASES = (
    "ai diagnosed",
    "system diagnosed",
    "automatic diagnosis",
    "diagnosed the patient",
    "prescribed by ai",
)

DISEASE_KEYS = ("diabetes", "hypertension", "cardiovascular_disease")

ALGORITHMS = ("logistic_regression", "decision_tree")

# Aligns with Prisma RiskDisease / RiskAlgorithm string values used later.
PRISMA_DISEASE = {
    "diabetes": "DIABETES",
    "hypertension": "HYPERTENSION",
    "cardiovascular_disease": "CARDIOVASCULAR_DISEASE",
}

PRISMA_ALGORITHM = {
    "logistic_regression": "LOGISTIC_REGRESSION",
    "decision_tree": "DECISION_TREE",
}

FEATURE_SCHEMA_VERSION = "0.1.0-research"
DEFAULT_RANDOM_SEED = 42
