"""Preprocessing package — Phase 4B dataset preparation (no model training)."""

from .ingestion import IngestionError, load_cleveland_raw, load_diabetes_raw, load_hypertension_raw
from .leakage import assert_no_target_in_features, audit_features
from .pipelines import build_feature_preprocessor, describe_preprocessor_policy
from .prepare import prepare_all, prepare_cvd, prepare_diabetes, prepare_hypertension
from .profiling import profile_dataframe
from .splitting import stratified_train_val_test_split
from .targets import prepare_cvd_target, prepare_diabetes_target, prepare_hypertension_target

__all__ = [
    "IngestionError",
    "assert_no_target_in_features",
    "audit_features",
    "build_feature_preprocessor",
    "describe_preprocessor_policy",
    "load_cleveland_raw",
    "load_diabetes_raw",
    "load_hypertension_raw",
    "prepare_all",
    "prepare_cvd",
    "prepare_cvd_target",
    "prepare_diabetes",
    "prepare_diabetes_target",
    "prepare_hypertension",
    "prepare_hypertension_target",
    "profile_dataframe",
    "stratified_train_val_test_split",
]
