/**
 * Phase 4J compatibility decision.
 *
 * Registered models require the full Phase 4B research feature schema.
 * AfriCare Phase 3 does not collect several of those fields, and some
 * look-alike clinical values are not the same definition as the research feature.
 * There is no safe way to complete a vector without inventing values.
 */

export type DiseaseCompatibility = {
  disease: "DIABETES" | "HYPERTENSION" | "CARDIOVASCULAR_DISEASE";
  modelIds: string[];
  safeFullMapping: false;
  blockedFeatures: Array<{ feature: string; reason: string }>;
  availableWhenRecorded: string[];
  nextStep: string;
};

export const FEATURE_COMPATIBILITY: DiseaseCompatibility[] = [
  {
    disease: "DIABETES",
    modelIds: ["LR-DIABETES-001", "DT-DIABETES-001"],
    safeFullMapping: false,
    availableWhenRecorded: ["BMI", "Sex", "Age", "HighChol", "Stroke", "HeartDiseaseorAttack"],
    blockedFeatures: [
      { feature: "HighBP", reason: "Survey high-blood-pressure status is not the same as a measured blood pressure." },
      { feature: "CholCheck", reason: "No structured cholesterol-check-in-five-years field." },
      { feature: "Smoker", reason: "No structured smoking field." },
      { feature: "PhysActivity", reason: "No structured physical-activity field." },
      { feature: "Fruits", reason: "No diet field." },
      { feature: "Veggies", reason: "No diet field." },
      { feature: "HvyAlcoholConsump", reason: "No alcohol field." },
      { feature: "AnyHealthcare", reason: "No coverage field." },
      { feature: "NoDocbcCost", reason: "No cost-barrier field." },
      { feature: "GenHlth", reason: "No general-health rating." },
      { feature: "MentHlth", reason: "No mental-health-days field." },
      { feature: "PhysHlth", reason: "No physical-health-days field." },
      { feature: "DiffWalk", reason: "No mobility field." },
      { feature: "Education", reason: "No education field." },
      { feature: "Income", reason: "No income field." },
    ],
    nextStep:
      "Collect the missing structured fields and evaluate a new model, or train a separate model on only the deployment-candidate features. Do not fill gaps with constants.",
  },
  {
    disease: "HYPERTENSION",
    modelIds: ["LR-HYPERTENSION-001", "DT-HYPERTENSION-001"],
    safeFullMapping: false,
    availableWhenRecorded: ["BMI", "Sex", "Age", "HighChol", "Stroke", "HeartDiseaseorAttack", "Diabetes_binary"],
    blockedFeatures: [
      { feature: "HighBP", reason: "HighBP is the hypertension target and must not be sent as a feature." },
      { feature: "CholCheck", reason: "No structured cholesterol-check-in-five-years field." },
      { feature: "Smoker", reason: "No structured smoking field." },
      { feature: "PhysActivity", reason: "No structured physical-activity field." },
      { feature: "Fruits", reason: "No diet field." },
      { feature: "Veggies", reason: "No diet field." },
      { feature: "HvyAlcoholConsump", reason: "No alcohol field." },
      { feature: "AnyHealthcare", reason: "No coverage field." },
      { feature: "NoDocbcCost", reason: "No cost-barrier field." },
      { feature: "GenHlth", reason: "No general-health rating." },
      { feature: "MentHlth", reason: "No mental-health-days field." },
      { feature: "PhysHlth", reason: "No physical-health-days field." },
      { feature: "DiffWalk", reason: "No mobility field." },
      { feature: "Education", reason: "No education field." },
      { feature: "Income", reason: "No income field." },
    ],
    nextStep:
      "Same as diabetes: a new evaluated model is required before a normal chart can produce a hypertension classification.",
  },
  {
    disease: "CARDIOVASCULAR_DISEASE",
    modelIds: ["LR-CVD-001", "DT-CVD-001"],
    safeFullMapping: false,
    availableWhenRecorded: ["age", "sex", "trestbps", "chol", "fbs"],
    blockedFeatures: [
      { feature: "cp", reason: "Coded chest-pain type is not collected." },
      { feature: "restecg", reason: "No structured resting ECG field." },
      { feature: "thalach", reason: "Maximum exercise heart rate is not a resting heart rate." },
      { feature: "exang", reason: "Exercise-induced angina is not collected." },
      { feature: "oldpeak", reason: "Exercise ECG ST depression is not collected." },
      { feature: "slope", reason: "Exercise ECG slope is not collected." },
      { feature: "ca", reason: "Fluoroscopy vessel count is not collected." },
      { feature: "thal", reason: "Thallium stress-test coding is not collected." },
    ],
    nextStep:
      "Keep explicit candidate selection. Do not choose a winner. A chart-compatible CVD model needs a new training and evaluation cycle. The existing held-out CVD sample remains small.",
  },
];
