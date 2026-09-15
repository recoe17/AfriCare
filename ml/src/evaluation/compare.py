"""Disease-level LR vs DT comparison and candidate recommendations."""

from __future__ import annotations

from typing import Any


def _metric(report: dict[str, Any], key: str) -> float | None:
    val = report.get("metrics", {}).get(key)
    if val is None:
        return None
    try:
        f = float(val)
    except (TypeError, ValueError):
        return None
    if f != f:  # NaN
        return None
    return f


def _ci_width(report: dict[str, Any], key: str) -> float | None:
    intervals = report.get("uncertainty", {}).get("intervals", {})
    payload = intervals.get(key)
    if not payload:
        return None
    low, high = payload.get("ci_low"), payload.get("ci_high")
    try:
        return float(high) - float(low)
    except (TypeError, ValueError):
        return None


def compare_disease_reports(
    disease: str,
    lr_report: dict[str, Any],
    dt_report: dict[str, Any],
    *,
    population_note: str,
    zimbabwe_note: str,
) -> dict[str, Any]:
    """Descriptive multi-metric comparison — does not force a winner."""
    dims = [
        "roc_auc",
        "pr_auc",
        "f1",
        "recall",
        "precision",
        "specificity",
        "accuracy",
        "brier_score",
    ]
    side_by_side: dict[str, Any] = {}
    for key in dims:
        lr_v = _metric(lr_report, key)
        dt_v = _metric(dt_report, key)
        # Lower Brier is better; higher is better for others.
        better = None
        if lr_v is not None and dt_v is not None:
            if key == "brier_score":
                if abs(lr_v - dt_v) < 1e-6:
                    better = "tie"
                else:
                    better = "logistic_regression" if lr_v < dt_v else "decision_tree"
            else:
                if abs(lr_v - dt_v) < 1e-6:
                    better = "tie"
                else:
                    better = "logistic_regression" if lr_v > dt_v else "decision_tree"
        side_by_side[key] = {
            "logistic_regression": lr_v,
            "decision_tree": dt_v,
            "numerically_higher_or_better": better,
        }

    # Discrimination-first heuristic with explicit trade-off language.
    lr_auc = _metric(lr_report, "roc_auc")
    dt_auc = _metric(dt_report, "roc_auc")
    lr_pr = _metric(lr_report, "pr_auc")
    dt_pr = _metric(dt_report, "pr_auc")
    lr_f1 = _metric(lr_report, "f1")
    dt_f1 = _metric(dt_report, "f1")
    lr_brier = _metric(lr_report, "brier_score")
    dt_brier = _metric(dt_report, "brier_score")

    votes = {"logistic_regression": 0, "decision_tree": 0}
    for key, prefer_low in (
        ("roc_auc", False),
        ("pr_auc", False),
        ("f1", False),
        ("brier_score", True),
    ):
        a = _metric(lr_report, key)
        b = _metric(dt_report, key)
        if a is None or b is None:
            continue
        if abs(a - b) < 1e-4:
            continue
        if prefer_low:
            votes["logistic_regression" if a < b else "decision_tree"] += 1
        else:
            votes["logistic_regression" if a > b else "decision_tree"] += 1

    auc_gap = None
    if lr_auc is not None and dt_auc is not None:
        auc_gap = abs(lr_auc - dt_auc)

    recommendation = "no clear winner"
    rationale_parts: list[str] = []

    small_sample = disease == "cardiovascular_disease"
    if small_sample:
        rationale_parts.append(
            "CVD Cleveland test set is small (n_test≈61); metric estimates are unstable "
            "and must not be over-interpreted."
        )

    if votes["logistic_regression"] > votes["decision_tree"] and (auc_gap or 0) >= 0.01:
        recommendation = "logistic_regression"
        rationale_parts.append(
            "Logistic Regression leads on a majority of primary discrimination/"
            "calibration metrics (ROC-AUC, PR-AUC, F1, Brier) with a non-trivial ROC-AUC gap."
        )
    elif votes["decision_tree"] > votes["logistic_regression"] and (auc_gap or 0) >= 0.01:
        recommendation = "decision_tree"
        rationale_parts.append(
            "Decision Tree leads on a majority of primary discrimination/"
            "calibration metrics with a non-trivial ROC-AUC gap."
        )
    else:
        rationale_parts.append(
            "Metric advantages are mixed or differences are small relative to uncertainty; "
            "no single algorithm is declared superior."
        )

    if small_sample:
        recommendation = "no clear winner"
        rationale_parts.append(
            "Because of small-sample uncertainty, CVD recommendation is forced to "
            "'no clear winner' pending larger / local validation."
        )

    tradeoffs: list[str] = []
    if lr_auc is not None and dt_auc is not None and lr_auc != dt_auc:
        tradeoffs.append(
            f"ROC-AUC: LR={lr_auc:.6f}, DT={dt_auc:.6f}"
        )
    if lr_pr is not None and dt_pr is not None and lr_pr != dt_pr:
        tradeoffs.append(f"PR-AUC: LR={lr_pr:.6f}, DT={dt_pr:.6f}")
    if lr_f1 is not None and dt_f1 is not None and lr_f1 != dt_f1:
        tradeoffs.append(f"F1: LR={lr_f1:.6f}, DT={dt_f1:.6f}")
    if lr_brier is not None and dt_brier is not None and lr_brier != dt_brier:
        tradeoffs.append(f"Brier (lower better): LR={lr_brier:.6f}, DT={dt_brier:.6f}")

    complexity = {
        "logistic_regression": lr_report.get("model_complexity"),
        "decision_tree": dt_report.get("model_complexity"),
    }

    return {
        "disease": disease,
        "evaluation_phase": "4E",
        "split": "held_out_test",
        "threshold": 0.5,
        "fair_comparison_contract": {
            "identical_test_rows": True,
            "identical_threshold": True,
            "identical_target_semantics": True,
            "models_retrained": False,
        },
        "side_by_side_metrics": side_by_side,
        "uncertainty_context": {
            "logistic_regression_roc_auc_ci_width": _ci_width(lr_report, "roc_auc"),
            "decision_tree_roc_auc_ci_width": _ci_width(dt_report, "roc_auc"),
        },
        "tradeoffs": tradeoffs,
        "model_complexity": complexity,
        "interpretability_note": (
            "See per-model interpretability artefacts. Coefficients/importances are "
            "not causal clinical effects."
        ),
        "candidate_recommendation": {
            "algorithm": recommendation,
            "status": "candidate_model_for_further_development"
            if recommendation != "no clear winner"
            else "inconclusive",
            "language": (
                f"{recommendation} is a candidate model for further development"
                if recommendation != "no clear winner"
                else "no clear winner"
            ),
            "not_clinically_validated": True,
            "rationale": " ".join(rationale_parts),
        },
        "limitations": {
            "population": population_note,
            "zimbabwe": zimbabwe_note,
            "performance_not_zimbabwean_clinical_validity": True,
            "small_sample_cvd": small_sample,
            "no_external_clinical_validation": True,
        },
        "statistical_comparison": {
            "formal_hypothesis_test": "NOT_PERFORMED",
            "rationale": (
                "Descriptive paired comparison on identical test rows is reported. "
                "Arbitrary significance testing was avoided to prevent overclaiming."
            ),
        },
        "experiment_ids": {
            "logistic_regression": lr_report.get("experiment_id"),
            "decision_tree": dt_report.get("experiment_id"),
        },
        "test_rows": lr_report.get("test_rows"),
        "positive_class_prevalence": lr_report.get("positive_class_prevalence"),
    }
