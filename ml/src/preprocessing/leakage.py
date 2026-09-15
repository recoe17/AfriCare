"""Leakage audit and feature selection helpers (Phase 4B)."""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any


@dataclass
class LeakageFinding:
    feature: str
    dataset: str
    leakage_type: str
    decision: str
    reason: str

    def to_dict(self) -> dict[str, Any]:
        return {
            "feature": self.feature,
            "dataset": self.dataset,
            "leakage_type": self.leakage_type,
            "decision": self.decision,
            "reason": self.reason,
        }


@dataclass
class LeakageAudit:
    dataset: str
    findings: list[LeakageFinding] = field(default_factory=list)
    retained_features: list[str] = field(default_factory=list)
    excluded_features: list[str] = field(default_factory=list)

    def to_dict(self) -> dict[str, Any]:
        return {
            "dataset": self.dataset,
            "findings": [f.to_dict() for f in self.findings],
            "retained_features": self.retained_features,
            "excluded_features": self.excluded_features,
        }


def audit_features(
    *,
    dataset: str,
    candidate_features: list[str],
    target_column: str,
    explicit_exclusions: dict[str, str] | None = None,
) -> LeakageAudit:
    """
    Exclude the target column and any explicitly documented leakage/proxy features.
    Does not invent subject IDs.
    """
    explicit_exclusions = explicit_exclusions or {}
    audit = LeakageAudit(dataset=dataset)
    retained: list[str] = []
    excluded: list[str] = []

    for name in candidate_features:
        if name == target_column:
            finding = LeakageFinding(
                feature=name,
                dataset=dataset,
                leakage_type="direct",
                decision="exclude",
                reason="Feature is identical to the target column.",
            )
            audit.findings.append(finding)
            excluded.append(name)
            continue
        if name in explicit_exclusions:
            finding = LeakageFinding(
                feature=name,
                dataset=dataset,
                leakage_type="documented",
                decision="exclude",
                reason=explicit_exclusions[name],
            )
            audit.findings.append(finding)
            excluded.append(name)
            continue
        retained.append(name)

    # Always record target exclusion even if not in candidate list
    if target_column not in candidate_features:
        audit.findings.append(
            LeakageFinding(
                feature=target_column,
                dataset=dataset,
                leakage_type="direct",
                decision="exclude",
                reason="Target column must never be used as a feature.",
            )
        )
        if target_column not in excluded:
            excluded.append(target_column)

    audit.retained_features = retained
    audit.excluded_features = excluded
    return audit


def assert_no_target_in_features(features: list[str], target_column: str) -> None:
    if target_column in features:
        raise ValueError(f"Target leakage: {target_column!r} present in feature list")
