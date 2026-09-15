"""Clinical / research boundary helpers for AfriCare ML language."""

from __future__ import annotations

from .constants import FORBIDDEN_OUTPUT_PHRASES


def assert_decision_support_language(text: str) -> None:
    """Raise ValueError if text uses forbidden diagnostic / prescribing claims."""
    lowered = text.lower()
    for phrase in FORBIDDEN_OUTPUT_PHRASES:
        if phrase in lowered:
            raise ValueError(
                f"Forbidden clinical claim language detected: {phrase!r}. "
                "Use model-estimated risk / predicted risk probability / "
                "risk classification wording instead."
            )


CLINICAL_BOUNDARY_STATEMENT = (
    "AfriCare ML outputs are decision-support research signals "
    "(model-estimated risk / risk classification). They must not diagnose patients, "
    "prescribe medication, automatically create diagnoses or medications, or alter "
    "laboratory results or vital signs. The clinician remains responsible for "
    "clinical interpretation."
)
