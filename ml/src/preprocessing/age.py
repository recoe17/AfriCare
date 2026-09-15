"""Prediction-time age derivation helpers (Phase 4B documentation + utilities)."""

from __future__ import annotations

from datetime import date, datetime


class AgeDerivationError(ValueError):
    pass


def age_years_at(
    date_of_birth: date | datetime | str,
    prediction_date: date | datetime | str,
) -> int:
    """
    Deterministic whole-year age at prediction_date.

    age = prediction_date - date_of_birth (completed years).
    Does not store age as a permanent patient attribute.
    """
    dob = _as_date(date_of_birth, "date_of_birth")
    pred = _as_date(prediction_date, "prediction_date")
    if dob > pred:
        raise AgeDerivationError("date_of_birth cannot be after prediction_date")
    years = pred.year - dob.year - ((pred.month, pred.day) < (dob.month, dob.day))
    if years < 0 or years > 120:
        raise AgeDerivationError(f"unrealistic age: {years}")
    return years


def _as_date(value: date | datetime | str, field: str) -> date:
    if isinstance(value, datetime):
        return value.date()
    if isinstance(value, date):
        return value
    if isinstance(value, str):
        try:
            return date.fromisoformat(value[:10])
        except ValueError as exc:
            raise AgeDerivationError(f"invalid {field}: {value!r}") from exc
    raise AgeDerivationError(f"invalid {field} type: {type(value)!r}")
