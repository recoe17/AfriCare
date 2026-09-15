"""AfriCare EMR feature mapping classifications (Phase 4B)."""

from __future__ import annotations

from typing import Any

# mapping_status: DIRECT | DERIVED | PROXY | NOT_AVAILABLE | NOT_APPROPRIATE

DIABETES_AFRICARE_MAPPING: dict[str, dict[str, Any]] = {
    "HighBP": {
        "status": "PROXY",
        "africare": "VitalSign.systolicBp/diastolicBp interpreted by clinician — not equivalent to survey HighBP",
        "prediction_time_available": False,
        "reason": "Survey awareness/status ≠ measured BP; do not auto-derive HighBP from vitals for research parity",
    },
    "HighChol": {
        "status": "PROXY",
        "africare": "LaboratoryResult cholesterol panels if recorded",
        "prediction_time_available": True,
        "reason": "Only if a prior/current lab result exists at assessment time",
    },
    "CholCheck": {
        "status": "NOT_AVAILABLE",
        "africare": None,
        "prediction_time_available": False,
        "reason": "No Phase 3 structured chol-check-in-5-years field",
    },
    "BMI": {
        "status": "DERIVED",
        "africare": "VitalSign.bmi from heightCm/weightKg",
        "prediction_time_available": True,
        "reason": "Derived at observation/assessment time from height and weight",
    },
    "Smoker": {
        "status": "NOT_AVAILABLE",
        "africare": None,
        "prediction_time_available": False,
        "reason": "No Phase 3 structured smoking field",
    },
    "Stroke": {
        "status": "PROXY",
        "africare": "Diagnosis history if clinician-entered",
        "prediction_time_available": True,
        "reason": "Only prior clinician-entered diagnoses; never ML-written",
    },
    "HeartDiseaseorAttack": {
        "status": "PROXY",
        "africare": "Diagnosis history if clinician-entered",
        "prediction_time_available": True,
        "reason": "Only prior clinician-entered diagnoses",
    },
    "PhysActivity": {
        "status": "NOT_AVAILABLE",
        "africare": None,
        "prediction_time_available": False,
        "reason": "No Phase 3 structured physical-activity field",
    },
    "Fruits": {
        "status": "NOT_AVAILABLE",
        "africare": None,
        "prediction_time_available": False,
        "reason": "No Phase 3 diet fields",
    },
    "Veggies": {
        "status": "NOT_AVAILABLE",
        "africare": None,
        "prediction_time_available": False,
        "reason": "No Phase 3 diet fields",
    },
    "HvyAlcoholConsump": {
        "status": "NOT_AVAILABLE",
        "africare": None,
        "prediction_time_available": False,
        "reason": "No Phase 3 alcohol field",
    },
    "AnyHealthcare": {
        "status": "NOT_AVAILABLE",
        "africare": None,
        "prediction_time_available": False,
        "reason": "No insurance/coverage field in Phase 3",
    },
    "NoDocbcCost": {
        "status": "NOT_AVAILABLE",
        "africare": None,
        "prediction_time_available": False,
        "reason": "No cost-barrier field in Phase 3",
    },
    "GenHlth": {
        "status": "NOT_AVAILABLE",
        "africare": None,
        "prediction_time_available": False,
        "reason": "No general-health rating field",
    },
    "MentHlth": {
        "status": "NOT_AVAILABLE",
        "africare": None,
        "prediction_time_available": False,
        "reason": "No mental-health days field",
    },
    "PhysHlth": {
        "status": "NOT_AVAILABLE",
        "africare": None,
        "prediction_time_available": False,
        "reason": "No physical-health days field",
    },
    "DiffWalk": {
        "status": "NOT_AVAILABLE",
        "africare": None,
        "prediction_time_available": False,
        "reason": "No mobility field",
    },
    "Sex": {
        "status": "DIRECT",
        "africare": "Patient.sex",
        "prediction_time_available": True,
        "reason": "Demographics available at assessment",
    },
    "Age": {
        "status": "DERIVED",
        "africare": "prediction_date - Patient.dateOfBirth",
        "prediction_time_available": True,
        "reason": "Age must be derived at prediction time; not stored as a permanent age attribute",
    },
    "Education": {
        "status": "NOT_AVAILABLE",
        "africare": None,
        "prediction_time_available": False,
        "reason": "No education field in Phase 3",
    },
    "Income": {
        "status": "NOT_AVAILABLE",
        "africare": None,
        "prediction_time_available": False,
        "reason": "No income field in Phase 3",
    },
    "Diabetes_binary": {
        "status": "NOT_APPROPRIATE",
        "africare": "Diagnosis",
        "prediction_time_available": False,
        "reason": "Target or post-outcome label; must not be a feature for diabetes models",
    },
}

HYPERTENSION_AFRICARE_MAPPING: dict[str, dict[str, Any]] = {
    **{k: v for k, v in DIABETES_AFRICARE_MAPPING.items() if k != "HighBP"},
    "Diabetes_binary": {
        "status": "PROXY",
        "africare": "Diagnosis history if clinician-entered",
        "prediction_time_available": True,
        "reason": "Prior diabetes-related diagnosis only; never auto-created by ML",
    },
    "HighBP": {
        "status": "NOT_APPROPRIATE",
        "africare": "VitalSign BP",
        "prediction_time_available": False,
        "reason": "Target column for hypertension experiment — excluded from features",
    },
}

CVD_AFRICARE_MAPPING: dict[str, dict[str, Any]] = {
    "age": {
        "status": "DERIVED",
        "africare": "prediction_date - Patient.dateOfBirth",
        "prediction_time_available": True,
        "reason": "Derived at prediction time",
    },
    "sex": {
        "status": "DIRECT",
        "africare": "Patient.sex",
        "prediction_time_available": True,
        "reason": "Demographics available",
    },
    "cp": {
        "status": "PROXY",
        "africare": "Encounter.chiefComplaint / notes",
        "prediction_time_available": False,
        "reason": "Unstructured; coded chest-pain type not in Phase 3",
    },
    "trestbps": {
        "status": "PROXY",
        "africare": "VitalSign.systolicBp",
        "prediction_time_available": True,
        "reason": "Resting systolic approx; not identical coding",
    },
    "chol": {
        "status": "PROXY",
        "africare": "LaboratoryResult cholesterol if recorded",
        "prediction_time_available": True,
        "reason": "Only if lab available at assessment",
    },
    "fbs": {
        "status": "PROXY",
        "africare": "LaboratoryResult glucose if recorded",
        "prediction_time_available": True,
        "reason": "Binary fasting threshold differs from raw glucose",
    },
    "restecg": {
        "status": "NOT_AVAILABLE",
        "africare": None,
        "prediction_time_available": False,
        "reason": "No ECG structured field in Phase 3",
    },
    "thalach": {
        "status": "NOT_APPROPRIATE",
        "africare": "VitalSign.heartRate",
        "prediction_time_available": False,
        "reason": "Max exercise HR ≠ resting HR; not available at typical outpatient assessment",
    },
    "exang": {
        "status": "NOT_AVAILABLE",
        "africare": None,
        "prediction_time_available": False,
        "reason": "Exercise angina requires stress test context",
    },
    "oldpeak": {
        "status": "NOT_AVAILABLE",
        "africare": None,
        "prediction_time_available": False,
        "reason": "Exercise ECG metric not in EMR",
    },
    "slope": {
        "status": "NOT_AVAILABLE",
        "africare": None,
        "prediction_time_available": False,
        "reason": "Exercise ECG metric not in EMR",
    },
    "ca": {
        "status": "NOT_AVAILABLE",
        "africare": None,
        "prediction_time_available": False,
        "reason": "Fluoroscopy / angiography not in Phase 3",
    },
    "thal": {
        "status": "NOT_AVAILABLE",
        "africare": None,
        "prediction_time_available": False,
        "reason": "Thalassemia coding not in Phase 3",
    },
}


def research_vs_deployment_features(
    feature_names: list[str],
    mapping: dict[str, dict[str, Any]],
) -> dict[str, Any]:
    """
    Research models may train on full source feature sets.
    Deployment-ready subset = features marked prediction_time_available True
    AND status in DIRECT/DERIVED/PROXY (not NOT_AVAILABLE/NOT_APPROPRIATE).
    """
    research = list(feature_names)
    deployment = []
    excluded_from_deployment = []
    for name in feature_names:
        meta = mapping.get(name, {})
        ok = bool(meta.get("prediction_time_available")) and meta.get("status") in {
            "DIRECT",
            "DERIVED",
            "PROXY",
        }
        if ok:
            deployment.append(name)
        else:
            excluded_from_deployment.append(
                {
                    "feature": name,
                    "status": meta.get("status", "UNKNOWN"),
                    "reason": meta.get("reason", "NOT AVAILABLE"),
                }
            )
    return {
        "research_feature_set": research,
        "deployment_candidate_feature_set": deployment,
        "excluded_from_deployment": excluded_from_deployment,
        "note": (
            "Phase 4B trains/prepares research matrices on the full research feature set. "
            "Phase 4H must not silently assume unavailable EMR fields exist."
        ),
    }
