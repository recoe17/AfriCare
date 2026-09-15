"""Phase 4B dataset preparation orchestrator.

Acquire → validate → profile → targets → leakage → split → preprocess schema check.
Does NOT train Logistic Regression or Decision Tree.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import pandas as pd

from common.config import load_disease_config, load_experiment_defaults
from common.paths import data_dir, ml_root, reports_dir
from preprocessing.ingestion import (
    DIABETES_BINARY_FEATURES,
    IngestionError,
    load_cleveland_raw,
    load_diabetes_raw,
    load_hypertension_raw,
)
from preprocessing.leakage import assert_no_target_in_features, audit_features
from preprocessing.mapping import (
    CVD_AFRICARE_MAPPING,
    DIABETES_AFRICARE_MAPPING,
    HYPERTENSION_AFRICARE_MAPPING,
    research_vs_deployment_features,
)
from preprocessing.pipelines import build_feature_preprocessor, describe_preprocessor_policy
from preprocessing.profiling import profile_dataframe
from preprocessing.splitting import stratified_train_val_test_split
from preprocessing.targets import (
    prepare_cvd_target,
    prepare_diabetes_target,
    prepare_hypertension_target,
)


def _write_json(path: Path, payload: dict[str, Any]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(payload, indent=2, sort_keys=True) + "\n", encoding="utf-8")


def _save_split_frames(
    out_dir: Path,
    split,
) -> None:
    out_dir.mkdir(parents=True, exist_ok=True)
    split.X_train.to_csv(out_dir / "X_train.csv", index=False)
    split.X_val.to_csv(out_dir / "X_val.csv", index=False)
    split.X_test.to_csv(out_dir / "X_test.csv", index=False)
    split.y_train.to_csv(out_dir / "y_train.csv", index=False, header=True)
    split.y_val.to_csv(out_dir / "y_val.csv", index=False, header=True)
    split.y_test.to_csv(out_dir / "y_test.csv", index=False, header=True)


def _validate_preprocessor(split, numeric: list[str], categorical: list[str]) -> dict[str, Any]:
    """Fit transformers on train only; transform val/test for schema validation — no classifier."""
    results = {}
    for name, scale in (("logistic_regression", True), ("decision_tree", False)):
        pre = build_feature_preprocessor(
            numeric_features=numeric,
            categorical_features=categorical,
            scale_numeric=scale,
        )
        Xt = pre.fit_transform(split.X_train)
        Xv = pre.transform(split.X_val)
        Xs = pre.transform(split.X_test)
        results[name] = {
            "scale_numeric": scale,
            "n_features_out": int(Xt.shape[1]),
            "train_rows": int(Xt.shape[0]),
            "val_rows": int(Xv.shape[0]),
            "test_rows": int(Xs.shape[0]),
        }
    return results


def prepare_diabetes() -> dict[str, Any]:
    defaults = load_experiment_defaults()
    disease = load_disease_config("diabetes")
    frame, ingestion = load_diabetes_raw()
    target = prepare_diabetes_target(frame)
    aligned = frame.loc[target.y.index]
    feature_candidates = list(DIABETES_BINARY_FEATURES)
    audit = audit_features(
        dataset="cdc_diabetes_health_indicators_brfss2015",
        candidate_features=feature_candidates,
        target_column="Diabetes_binary",
        explicit_exclusions={},
    )
    assert_no_target_in_features(audit.retained_features, "Diabetes_binary")
    X = aligned[audit.retained_features].copy()
    y = target.y

    # Drop exact duplicate feature+target rows to reduce duplicate leakage across splits
    combined = X.copy()
    combined["__target__"] = y
    before = len(combined)
    combined = combined.drop_duplicates()
    dup_dropped = before - len(combined)
    y = combined.pop("__target__").astype(int)
    X = combined

    profile = profile_dataframe(pd.concat([X, y.rename("target")], axis=1), target_column="target")
    split = stratified_train_val_test_split(
        X,
        y,
        test_size=float(defaults["split"]["test_size"]),
        validation_size=float(defaults["split"]["validation_size"]),
        random_seed=int(defaults["random_seed"]),
        shuffle=bool(defaults["split"]["shuffle"]),
    )

    # BRFSS indicators are already numeric-coded; treat all as numeric for LR scaling
    numeric = list(audit.retained_features)
    categorical: list[str] = []
    pre_stats = _validate_preprocessor(split, numeric, categorical)
    mapping = research_vs_deployment_features(audit.retained_features, DIABETES_AFRICARE_MAPPING)

    out = data_dir("processed") / "diabetes"
    _save_split_frames(out, split)
    cleaned = pd.concat([X, y.rename("target")], axis=1)
    cleaned.to_csv(out / "cleaned.csv", index=False)

    manifest = {
        "disease": "diabetes",
        "status": "prepared",
        "dataset_id": disease["dataset_id"],
        "feature_schema_version": defaults["feature_schema_version"],
        "ingestion": ingestion.to_dict(),
        "target_definition": target.definition,
        "leakage_audit": audit.to_dict(),
        "duplicate_rows_dropped_before_split": dup_dropped,
        "profile": profile,
        "split": split.metadata,
        "features": {
            "research": audit.retained_features,
            "numeric": numeric,
            "categorical": categorical,
            "africare_mapping": mapping,
        },
        "preprocessing": {
            "policy": describe_preprocessor_policy(),
            "validation_transform_shapes": pre_stats,
        },
        "class_imbalance_strategy_future": [
            "class_weight='balanced' for Logistic Regression / Decision Tree (Phase 4C/4D)",
            "optional threshold adjustment at evaluation (Phase 4E)",
            "do not apply SMOTE unless separately justified; if used, train-split only",
        ],
        "training_runs": "NONE",
        "model_artefacts": "NONE",
    }
    _write_json(out / "manifest.json", manifest)
    _write_json(reports_dir() / "diabetes_profile.json", profile)
    _write_json(reports_dir() / "diabetes_leakage.json", audit.to_dict())
    return manifest


def prepare_hypertension() -> dict[str, Any]:
    defaults = load_experiment_defaults()
    disease = load_disease_config("hypertension")
    if disease.get("phase_4b_decision") != "APPROVED":
        raise IngestionError(
            "Hypertension dataset is not approved for processed preparation "
            f"(phase_4b_decision={disease.get('phase_4b_decision')!r})."
        )

    frame, ingestion = load_hypertension_raw()
    target = prepare_hypertension_target(frame)
    aligned = frame.loc[target.y.index]

    # Features: BRFSS indicators excluding HighBP; include Diabetes_binary as optional history proxy
    candidates = [c for c in DIABETES_BINARY_FEATURES if c != "HighBP"] + ["Diabetes_binary"]
    audit = audit_features(
        dataset="brfss2015_highbp_candidate",
        candidate_features=candidates,
        target_column="HighBP",
        explicit_exclusions={
            "HighBP": "Target column for hypertension classification.",
        },
    )
    assert_no_target_in_features(audit.retained_features, "HighBP")
    X = aligned[audit.retained_features].copy()
    y = target.y

    combined = X.copy()
    combined["__target__"] = y
    before = len(combined)
    combined = combined.drop_duplicates()
    dup_dropped = before - len(combined)
    y = combined.pop("__target__").astype(int)
    X = combined

    profile = profile_dataframe(pd.concat([X, y.rename("target")], axis=1), target_column="target")
    split = stratified_train_val_test_split(
        X,
        y,
        test_size=float(defaults["split"]["test_size"]),
        validation_size=float(defaults["split"]["validation_size"]),
        random_seed=int(defaults["random_seed"]),
        shuffle=bool(defaults["split"]["shuffle"]),
    )
    numeric = list(audit.retained_features)
    categorical: list[str] = []
    pre_stats = _validate_preprocessor(split, numeric, categorical)
    mapping = research_vs_deployment_features(audit.retained_features, HYPERTENSION_AFRICARE_MAPPING)

    out = data_dir("processed") / "hypertension"
    _save_split_frames(out, split)
    pd.concat([X, y.rename("target")], axis=1).to_csv(out / "cleaned.csv", index=False)

    manifest = {
        "disease": "hypertension",
        "status": "prepared",
        "phase_4b_decision": "APPROVED",
        "dataset_id": disease["dataset_id"],
        "feature_schema_version": defaults["feature_schema_version"],
        "ingestion": ingestion.to_dict(),
        "target_definition": target.definition,
        "leakage_audit": audit.to_dict(),
        "duplicate_rows_dropped_before_split": dup_dropped,
        "profile": profile,
        "split": split.metadata,
        "features": {
            "research": audit.retained_features,
            "numeric": numeric,
            "categorical": categorical,
            "africare_mapping": mapping,
        },
        "preprocessing": {
            "policy": describe_preprocessor_policy(),
            "validation_transform_shapes": pre_stats,
        },
        "approval_rationale": [
            "Documented binary HighBP target in public BRFSS indicators table",
            "Sufficient non-target predictors after excluding HighBP",
            "Leakage-controlled feature list",
            "Same CC BY 4.0 public source lineage as diabetes research table",
            "Limitations (self-report, US population, sparse AfriCare mapping) documented — not hidden",
        ],
        "class_imbalance_strategy_future": [
            "class_weight='balanced' (Phase 4C/4D)",
            "threshold review in Phase 4E",
        ],
        "training_runs": "NONE",
        "model_artefacts": "NONE",
    }
    _write_json(out / "manifest.json", manifest)
    _write_json(reports_dir() / "hypertension_profile.json", profile)
    _write_json(reports_dir() / "hypertension_leakage.json", audit.to_dict())
    return manifest


def prepare_cvd() -> dict[str, Any]:
    defaults = load_experiment_defaults()
    disease = load_disease_config("cardiovascular_disease")
    frame, ingestion = load_cleveland_raw()
    target = prepare_cvd_target(frame)
    aligned = frame.loc[target.y.index]
    feature_candidates = [
        "age",
        "sex",
        "cp",
        "trestbps",
        "chol",
        "fbs",
        "restecg",
        "thalach",
        "exang",
        "oldpeak",
        "slope",
        "ca",
        "thal",
    ]
    audit = audit_features(
        dataset="uci_heart_disease_cleveland",
        candidate_features=feature_candidates,
        target_column="num",
        explicit_exclusions={},
    )
    assert_no_target_in_features(audit.retained_features, "num")
    X = aligned[audit.retained_features].copy()
    y = target.y

    profile = profile_dataframe(
        pd.concat([X, y.rename("target")], axis=1),
        target_column="target",
        feature_columns=audit.retained_features,
    )
    split = stratified_train_val_test_split(
        X,
        y,
        test_size=float(defaults["split"]["test_size"]),
        validation_size=float(defaults["split"]["validation_size"]),
        random_seed=int(defaults["random_seed"]),
        shuffle=bool(defaults["split"]["shuffle"]),
    )

    # Classic Cleveland: treat continuous-ish as numeric; categoricals one-hot
    categorical = ["sex", "cp", "fbs", "restecg", "exang", "slope", "thal"]
    numeric = [c for c in audit.retained_features if c not in categorical]
    pre_stats = _validate_preprocessor(split, numeric, categorical)
    mapping = research_vs_deployment_features(audit.retained_features, CVD_AFRICARE_MAPPING)

    out = data_dir("processed") / "cardiovascular_disease"
    _save_split_frames(out, split)
    cleaned = aligned[audit.retained_features + ["num"]].copy()
    cleaned["target"] = y
    cleaned.to_csv(out / "cleaned.csv", index=False)

    manifest = {
        "disease": "cardiovascular_disease",
        "status": "prepared",
        "dataset_id": disease["dataset_id"],
        "feature_schema_version": defaults["feature_schema_version"],
        "ingestion": ingestion.to_dict(),
        "target_definition": target.definition,
        "leakage_audit": audit.to_dict(),
        "profile": profile,
        "split": split.metadata,
        "features": {
            "research": audit.retained_features,
            "numeric": numeric,
            "categorical": categorical,
            "africare_mapping": mapping,
        },
        "preprocessing": {
            "policy": describe_preprocessor_policy(),
            "validation_transform_shapes": pre_stats,
            "missing_value_notes": {
                "ca": "median imputation in numeric pipeline (train-fit later)",
                "thal": "most_frequent imputation in categorical pipeline (train-fit later)",
            },
        },
        "class_imbalance_strategy_future": [
            "Mild imbalance after binarization — monitor in Phase 4E",
            "class_weight='balanced' optional",
        ],
        "training_runs": "NONE",
        "model_artefacts": "NONE",
    }
    _write_json(out / "manifest.json", manifest)
    _write_json(reports_dir() / "cardiovascular_disease_profile.json", profile)
    _write_json(reports_dir() / "cardiovascular_disease_leakage.json", audit.to_dict())
    return manifest


def prepare_all() -> dict[str, Any]:
    results = {
        "diabetes": prepare_diabetes(),
        "cardiovascular_disease": prepare_cvd(),
        "hypertension": prepare_hypertension(),
    }
    summary = {
        "phase": "4B",
        "diseases_prepared": list(results.keys()),
        "hypertension_status": results["hypertension"].get("phase_4b_decision", "UNKNOWN"),
        "training_runs": "NONE",
        "model_artefacts": "NONE",
        "output_root": str((data_dir("processed")).relative_to(ml_root())),
    }
    _write_json(reports_dir() / "phase4b_preparation_summary.json", summary)
    return {"summary": summary, "results": results}


if __name__ == "__main__":
    payload = prepare_all()
    print(json.dumps(payload["summary"], indent=2))
