/**
 * Optional coding hints for the Prediction Lab.
 * Only statements supported by Phase 4B schema files or dataset provenance docs.
 * Do not invent clinic-equivalent meanings or undocumented category tables.
 */

type FeatureGuide = {
  label: string;
  hint?: string;
};

const GUIDES: Record<string, FeatureGuide> = {
  HighBP: {
    label: "Survey high blood pressure (not a clinic blood-pressure reading)",
    hint: "Research table coding: typically 0 or 1. Not measured clinic BP.",
  },
  HighChol: {
    label: "Survey high cholesterol",
    hint: "Research table coding: typically 0 or 1.",
  },
  CholCheck: {
    label: "Cholesterol check in the past 5 years",
    hint: "Research table coding: typically 0 or 1.",
  },
  BMI: {
    label: "Body mass index",
    hint: "Numeric BMI from the research table.",
  },
  Smoker: {
    label: "Smoked at least 100 cigarettes",
    hint: "Research table coding: typically 0 or 1.",
  },
  Stroke: {
    label: "Survey history of stroke",
    hint: "Research table coding: typically 0 or 1.",
  },
  HeartDiseaseorAttack: {
    label: "Survey history of coronary heart disease or heart attack",
    hint: "Research table coding: typically 0 or 1.",
  },
  PhysActivity: {
    label: "Physical activity in the past 30 days",
    hint: "Research table coding: typically 0 or 1.",
  },
  Fruits: {
    label: "Fruit consumption, survey coding",
    hint: "Research table coding: typically 0 or 1.",
  },
  Veggies: {
    label: "Vegetable consumption, survey coding",
    hint: "Research table coding: typically 0 or 1.",
  },
  HvyAlcoholConsump: {
    label: "Heavy alcohol consumption, survey coding",
    hint: "Research table coding: typically 0 or 1.",
  },
  AnyHealthcare: {
    label: "Any healthcare coverage",
    hint: "Research table coding: typically 0 or 1.",
  },
  NoDocbcCost: {
    label: "Could not see a doctor because of cost",
    hint: "Research table coding: typically 0 or 1.",
  },
  GenHlth: {
    label: "General health rating, survey scale",
    hint: "Ordinal survey coding from the research table.",
  },
  MentHlth: {
    label: "Days of poor mental health",
    hint: "Numeric day count from the research table.",
  },
  PhysHlth: {
    label: "Days of poor physical health",
    hint: "Numeric day count from the research table.",
  },
  DiffWalk: {
    label: "Difficulty walking",
    hint: "Research table coding: typically 0 or 1.",
  },
  Sex: {
    label: "Sex, using the dataset’s own coding",
    hint: "Survey sex coding from the research table (not AfriCare Patient.sex text).",
  },
  Age: {
    label: "Age bucket from the survey, not age in years",
    hint: "Ordinal age bucket from BRFSS-style coding, not calendar age in years.",
  },
  Education: {
    label: "Education level, survey scale",
    hint: "Ordinal survey coding from the research table.",
  },
  Income: {
    label: "Income level, survey scale",
    hint: "Ordinal survey coding from the research table.",
  },
  Diabetes_binary: {
    label: "Survey diabetes or prediabetes",
    hint: "Documented coding: 0 = no diabetes; 1 = prediabetes or diabetes (survey).",
  },
  age: {
    label: "Age in years",
    hint: "Numeric age in years (Cleveland research table).",
  },
  sex: {
    label: "Sex, using the Cleveland coding",
    hint: "Cleveland research coding (not AfriCare Patient.sex text).",
  },
  cp: {
    label: "Chest pain type",
    hint: "Categorical chest-pain code from the Cleveland research table.",
  },
  trestbps: {
    label: "Resting blood pressure (mm Hg)",
    hint: "Numeric resting blood pressure in mm Hg.",
  },
  chol: {
    label: "Serum cholesterol (mg/dl)",
    hint: "Numeric serum cholesterol in mg/dl.",
  },
  fbs: {
    label: "Fasting blood sugar above 120 mg/dl",
    hint: "Research coding for fasting blood sugar above 120 mg/dl.",
  },
  restecg: {
    label: "Resting electrocardiogram result",
    hint: "Categorical resting ECG code from the Cleveland research table.",
  },
  thalach: {
    label: "Maximum heart rate during exercise, not a resting pulse",
    hint: "Numeric maximum exercise heart rate — not a clinic resting pulse.",
  },
  exang: {
    label: "Exercise-induced angina",
    hint: "Categorical exercise-angina code from the Cleveland research table.",
  },
  oldpeak: {
    label: "ST depression caused by exercise compared with rest",
    hint: "Numeric ST depression from the Cleveland research table.",
  },
  slope: {
    label: "Slope of the peak exercise ST segment",
    hint: "Categorical ST-slope code from the Cleveland research table.",
  },
  ca: {
    label: "Number of major vessels seen on fluoroscopy",
    hint: "Numeric vessel count from the Cleveland research table.",
  },
  thal: {
    label: "Thallium stress-test code from the Cleveland table",
    hint: "Categorical thallium code from the Cleveland research table.",
  },
};

export function researchFeatureLabel(name: string) {
  return GUIDES[name]?.label ?? name;
}

export function researchFeatureHint(name: string) {
  return GUIDES[name]?.hint ?? null;
}
