/**
 * AfriCare → ML feature extraction (Phase 4H).
 *
 * Builds the Phase 4B research feature vector from authorized clinical data
 * available at assessment time. Does not invent values for NOT_AVAILABLE fields.
 */

import type { RiskDisease, Sex } from "@prisma/client";

import { ageYearsAt, brfssAgeBucket } from "@/lib/risk/age";
import { demoResearchFeaturesFor, isDemoScorableChart } from "@/lib/risk/demo-scorable-chart";
import { featuresFromSnapshot } from "@/lib/risk/research-coded-snapshot";
import {
  MODEL_META,
  RESEARCH_FEATURES,
  type RegisteredModelId,
} from "@/lib/risk/model-policy";
import { prisma } from "@/lib/db/prisma";

export type FeatureStatus = "AVAILABLE" | "MISSING" | "INVALID" | "NOT_MAPPABLE";

export type FeatureTrace = {
  feature: string;
  status: FeatureStatus;
  value?: number;
  source?: string;
  reason?: string;
};

export type FeatureExtractionResult = {
  modelId: RegisteredModelId;
  disease: RiskDisease;
  features: Record<string, number> | null;
  traces: FeatureTrace[];
  missingFeatures: string[];
};

function mapSexBrfss(sex: Sex): number | null {
  if (sex === "FEMALE") return 0;
  if (sex === "MALE") return 1;
  return null;
}

function mapSexCvd(sex: Sex): number | null {
  // Cleveland: 1 = male, 0 = female
  if (sex === "MALE") return 1;
  if (sex === "FEMALE") return 0;
  return null;
}

function diagnosisMatches(name: string, code: string | null, patterns: RegExp[]): boolean {
  const hay = `${name} ${code ?? ""}`.toLowerCase();
  return patterns.some((p) => p.test(hay));
}

const STROKE_PATTERNS = [/stroke/, /cva/, /cerebrovascular/, /i63/, /i64/, /g45/];
const HEART_PATTERNS = [
  /myocardial/,
  /heart attack/,
  /coronary/,
  /ischemic heart/,
  /i21/,
  /i22/,
  /i25/,
];
const DIABETES_PATTERNS = [/diabetes/, /diabetic/, /e10/, /e11/, /e13/, /e14/];
const CHOL_CODES = [/chol/, /lipid/, /ldl/, /hdl/, /triglyceride/];
const GLUCOSE_CODES = [/glucose/, /fasting/, /fbs/, /hba1c/, /sugar/];

async function loadClinicalContext(patientId: string, assessedAt: Date) {
  const [patient, vitals, labs, diagnoses] = await Promise.all([
    prisma.patient.findUnique({
      where: { id: patientId },
      select: {
        id: true,
        dateOfBirth: true,
        sex: true,
        researchCodedFeatures: true,
        identifiers: { select: { identifierValue: true } },
      },
    }),
    prisma.vitalSign.findMany({
      where: {
        patientId,
        recordedAt: { lte: assessedAt },
      },
      orderBy: { recordedAt: "desc" },
      take: 50,
    }),
    prisma.laboratoryResult.findMany({
      where: {
        patientId,
        resultedAt: { lte: assessedAt },
      },
      orderBy: { resultedAt: "desc" },
      take: 100,
    }),
    prisma.diagnosis.findMany({
      where: {
        patientId,
        diagnosedAt: { lte: assessedAt },
      },
      orderBy: { diagnosedAt: "desc" },
      take: 100,
    }),
  ]);
  return { patient, vitals, labs, diagnoses };
}

function latestVitalWith(
  vitals: Awaited<ReturnType<typeof loadClinicalContext>>["vitals"],
  predicate: (v: (typeof vitals)[number]) => boolean,
) {
  return vitals.find(predicate) ?? null;
}

function decimalToNumber(value: { toNumber(): number } | number | null | undefined): number | null {
  if (value == null) return null;
  if (typeof value === "number") return value;
  return value.toNumber();
}

/**
 * Extract features for one registered model.
 * Returns missingFeatures when the research contract cannot be satisfied from EMR.
 */
export async function extractFeaturesForModel(
  patientId: string,
  modelId: RegisteredModelId,
  assessedAt: Date,
): Promise<FeatureExtractionResult> {
  const meta = MODEL_META[modelId];
  const required = RESEARCH_FEATURES[meta.mlDisease];
  const ctx = await loadClinicalContext(patientId, assessedAt);
  const traces: FeatureTrace[] = [];
  const values: Record<string, number> = {};

  if (!ctx.patient) {
    return {
      modelId,
      disease: meta.disease,
      features: null,
      traces: [{ feature: "*", status: "MISSING", reason: "Patient not found" }],
      missingFeatures: [...required],
    };
  }

  const years = ageYearsAt(ctx.patient.dateOfBirth, assessedAt);
  const identifierValues = ctx.patient.identifiers.map((item) => item.identifierValue);
  if (isDemoScorableChart(identifierValues)) {
    const snapshot = demoResearchFeaturesFor(meta.mlDisease);
    if (!snapshot) {
      return {
        modelId,
        disease: meta.disease,
        features: null,
        traces: [{ feature: "*", status: "MISSING", reason: "Demonstration snapshot incomplete" }],
        missingFeatures: [...required],
      };
    }
    const demoMrn = identifierValues.find((value) => value.startsWith("DEMO-CHART-")) ?? "DEMO-CHART";
    return {
      modelId,
      disease: meta.disease,
      features: snapshot,
      traces: required.map((feature) => ({
        feature,
        status: "AVAILABLE" as const,
        value: snapshot[feature] as number,
        source: demoMrn,
        reason:
          "Prepared research-coded snapshot on the demonstration chart. Not derived from Zimbabwe clinic observations.",
      })),
      missingFeatures: [],
    };
  }
  const entered = featuresFromSnapshot(ctx.patient.researchCodedFeatures, meta.mlDisease);
  if (entered) {
    return {
      modelId,
      disease: meta.disease,
      features: entered,
      traces: required.map((feature) => ({
        feature,
        status: "AVAILABLE" as const,
        value: entered[feature] as number,
        source: "research-coded-entry",
        reason: "Staff-entered research-coded fields. Not inferred from clinic vitals or notes.",
      })),
      missingFeatures: [],
    };
  }
  const bmiVital = latestVitalWith(ctx.vitals, (v) => v.bmi != null || (v.heightCm != null && v.weightKg != null));
  const bmi =
    decimalToNumber(bmiVital?.bmi) ??
    (bmiVital
      ? (() => {
          const h = decimalToNumber(bmiVital.heightCm);
          const w = decimalToNumber(bmiVital.weightKg);
          if (h && w && h > 0 && w > 0) return Math.round((w / (h / 100) ** 2) * 100) / 100;
          return null;
        })()
      : null);
  const systolicVital = latestVitalWith(ctx.vitals, (v) => v.systolicBp != null);
  const cholLab = ctx.labs.find((l) =>
    CHOL_CODES.some((p) => p.test(`${l.testName} ${l.testCode ?? ""}`.toLowerCase())),
  );
  const glucoseLab = ctx.labs.find((l) =>
    GLUCOSE_CODES.some((p) => p.test(`${l.testName} ${l.testCode ?? ""}`.toLowerCase())),
  );
  const hasStroke = ctx.diagnoses.some((d) =>
    diagnosisMatches(d.diagnosisName, d.diagnosisCode, STROKE_PATTERNS),
  );
  const hasHeart = ctx.diagnoses.some((d) =>
    diagnosisMatches(d.diagnosisName, d.diagnosisCode, HEART_PATTERNS),
  );
  const hasDiabetesDx = ctx.diagnoses.some((d) =>
    diagnosisMatches(d.diagnosisName, d.diagnosisCode, DIABETES_PATTERNS),
  );

  const set = (feature: string, status: FeatureStatus, value?: number, source?: string, reason?: string) => {
    const trace: FeatureTrace = { feature, status };
    if (value !== undefined) trace.value = value;
    if (source !== undefined) trace.source = source;
    if (reason !== undefined) trace.reason = reason;
    traces.push(trace);
    if (status === "AVAILABLE" && value != null) values[feature] = value;
  };

  const notMappable = (feature: string, reason: string) =>
    set(feature, "NOT_MAPPABLE", undefined, undefined, reason);

  if (meta.mlDisease === "cardiovascular_disease") {
    // Cleveland-style features
    set("age", "AVAILABLE", years, "Patient.dateOfBirth");
    const sex = mapSexCvd(ctx.patient.sex);
    if (sex == null) set("sex", "INVALID", undefined, "Patient.sex", "Sex must be MALE or FEMALE");
    else set("sex", "AVAILABLE", sex, "Patient.sex");

    notMappable("cp", "Coded chest-pain type not in Phase 3 EMR");

    if (systolicVital?.systolicBp != null) {
      set("trestbps", "AVAILABLE", systolicVital.systolicBp, `VitalSign:${systolicVital.id}`);
    } else {
      set("trestbps", "MISSING", undefined, "VitalSign.systolicBp", "No systolic BP at/before assessment");
    }

    const cholVal = decimalToNumber(cholLab?.numericValue);
    if (cholVal != null) set("chol", "AVAILABLE", cholVal, `LaboratoryResult:${cholLab!.id}`);
    else set("chol", "MISSING", undefined, "LaboratoryResult", "No cholesterol lab at/before assessment");

    const glucoseVal = decimalToNumber(glucoseLab?.numericValue);
    if (glucoseVal != null) {
      // Cleveland fbs: 1 if fasting blood sugar > 120 mg/dl
      set("fbs", "AVAILABLE", glucoseVal > 120 ? 1 : 0, `LaboratoryResult:${glucoseLab!.id}`);
    } else {
      set("fbs", "MISSING", undefined, "LaboratoryResult", "No glucose lab at/before assessment");
    }

    for (const f of ["restecg", "thalach", "exang", "oldpeak", "slope", "ca", "thal"] as const) {
      notMappable(f, "Not available in Phase 3 AfriCare EMR for research parity");
    }
  } else {
    // BRFSS diabetes / hypertension
    notMappable(
      "HighBP",
      meta.mlDisease === "hypertension"
        ? "Target excluded / not auto-derived from vitals"
        : "Survey HighBP ≠ measured BP; not auto-derived for research parity",
    );

    if (cholValAvailable(cholLab)) {
      const chol = decimalToNumber(cholLab!.numericValue)!;
      set("HighChol", "AVAILABLE", chol >= 200 ? 1 : 0, `LaboratoryResult:${cholLab!.id}`);
    } else {
      set("HighChol", "MISSING", undefined, "LaboratoryResult", "No cholesterol lab at/before assessment");
    }

    notMappable("CholCheck", "No Phase 3 chol-check-in-5-years field");

    if (bmi != null) set("BMI", "AVAILABLE", bmi, bmiVital ? `VitalSign:${bmiVital.id}` : "VitalSign");
    else set("BMI", "MISSING", undefined, "VitalSign", "Height/weight required for BMI");

    notMappable("Smoker", "No Phase 3 structured smoking field");
    set("Stroke", "AVAILABLE", hasStroke ? 1 : 0, "Diagnosis history (proxy)");
    set("HeartDiseaseorAttack", "AVAILABLE", hasHeart ? 1 : 0, "Diagnosis history (proxy)");

    for (const f of [
      "PhysActivity",
      "Fruits",
      "Veggies",
      "HvyAlcoholConsump",
      "AnyHealthcare",
      "NoDocbcCost",
      "GenHlth",
      "MentHlth",
      "PhysHlth",
      "DiffWalk",
      "Education",
      "Income",
    ] as const) {
      notMappable(f, "Not available in Phase 3 AfriCare EMR");
    }

    const sex = mapSexBrfss(ctx.patient.sex);
    if (sex == null) set("Sex", "INVALID", undefined, "Patient.sex", "Sex must be MALE or FEMALE");
    else set("Sex", "AVAILABLE", sex, "Patient.sex");

    set("Age", "AVAILABLE", brfssAgeBucket(years), "Patient.dateOfBirth (BRFSS bucket)");

    if (meta.mlDisease === "hypertension") {
      set("Diabetes_binary", "AVAILABLE", hasDiabetesDx ? 1 : 0, "Diagnosis history (proxy)");
    }
  }

  const byName = new Map(traces.map((t) => [t.feature, t]));
  const missingFeatures: string[] = [];
  for (const feature of required) {
    const trace = byName.get(feature);
    if (!trace || trace.status !== "AVAILABLE" || trace.value == null) {
      missingFeatures.push(feature);
    }
  }

  if (missingFeatures.length > 0) {
    return {
      modelId,
      disease: meta.disease,
      features: null,
      traces,
      missingFeatures,
    };
  }

  const features: Record<string, number> = {};
  for (const feature of required) {
    const value = values[feature];
    if (value === undefined) {
      return {
        modelId,
        disease: meta.disease,
        features: null,
        traces,
        missingFeatures: [feature],
      };
    }
    features[feature] = value;
  }

  return {
    modelId,
    disease: meta.disease,
    features,
    traces,
    missingFeatures: [],
  };
}

function cholValAvailable(
  lab: { numericValue: { toNumber(): number } | number | null } | undefined,
): boolean {
  if (!lab) return false;
  return decimalToNumber(lab.numericValue) != null;
}

/** Test seam */
let extractImpl: typeof extractFeaturesForModel = extractFeaturesForModel;

export function setFeatureExtractionImpl(impl: typeof extractFeaturesForModel | null) {
  extractImpl = impl ?? extractFeaturesForModel;
}

export function extractFeatures(
  patientId: string,
  modelId: RegisteredModelId,
  assessedAt: Date,
) {
  return extractImpl(patientId, modelId, assessedAt);
}
