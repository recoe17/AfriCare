import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { UserStatus } from "@prisma/client";

import { POST as createRiskAssessmentRoute } from "@/app/api/v1/risk-assessments/route";
import { GET as getRiskAssessmentRoute } from "@/app/api/v1/risk-assessments/[id]/route";
import { GET as listPatientRiskAssessmentsRoute } from "@/app/api/v1/patients/[id]/risk-assessments/route";
import { SESSION_COOKIE_NAME, PERMISSIONS } from "@/lib/auth/constants";
import { hashPassword } from "@/lib/auth/password";
import { createSessionToken } from "@/lib/auth/session";
import { ageYearsAt, brfssAgeBucket } from "@/lib/risk/age";
import { mapBinaryToRiskClassification } from "@/lib/risk/classification";
import { MODEL_IDS, resolveModelsForDisease } from "@/lib/risk/model-policy";
import { prisma } from "@/lib/db/prisma";
import {
  setMlPredictImpl,
  validateMlPredictResponse,
} from "@/server/integrations/ml-api.client";
import {
  setFeatureExtractionImpl,
  type FeatureExtractionResult,
} from "@/server/services/risk-feature-extraction.service";

const runDb =
  process.env.RUN_DB_TESTS === "1" || process.env.DATABASE_URL?.includes("localhost");

const password = "AfriCare-Phase4H-Test-Password!";
const clinicianEmail = "phase4h.clinician@africare.local";
const nurseEmail = "phase4h.nurse@africare.local";
const outsiderEmail = "phase4h.outsider@africare.local";

const RISK_PERMISSIONS = [
  PERMISSIONS.PATIENT_READ,
  PERMISSIONS.PATIENT_CREATE,
  PERMISSIONS.ENCOUNTER_READ,
  PERMISSIONS.ENCOUNTER_CREATE,
  PERMISSIONS.VITAL_READ,
  PERMISSIONS.RISK_ASSESSMENT_READ,
  PERMISSIONS.RISK_ASSESSMENT_CREATE,
  PERMISSIONS.AUTH_SESSION_READ,
] as const;

const NURSE_PERMISSIONS = [
  PERMISSIONS.PATIENT_READ,
  PERMISSIONS.AUTH_SESSION_READ,
] as const;

function cookieHeader(token: string) {
  return { cookie: `${SESSION_COOKIE_NAME}=${token}` };
}

async function attachPermissions(roleId: string, codes: readonly string[]) {
  for (const code of codes) {
    const permission = await prisma.permission.upsert({
      where: { code },
      update: {},
      create: { code, name: code },
    });
    await prisma.rolePermission.upsert({
      where: {
        roleId_permissionId: { roleId, permissionId: permission.id },
      },
      update: {},
      create: { roleId, permissionId: permission.id },
    });
  }
}

function mockCompleteFeatures(modelId: string): FeatureExtractionResult {
  const disease = modelId.includes("DIABETES")
    ? "DIABETES"
    : modelId.includes("HYPERTENSION")
      ? "HYPERTENSION"
      : "CARDIOVASCULAR_DISEASE";
  const features: Record<string, number> = {};
  if (disease === "CARDIOVASCULAR_DISEASE") {
    for (const f of [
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
    ]) {
      features[f] = 0;
    }
    features.age = 55;
    features.sex = 1;
    features.trestbps = 130;
    features.chol = 200;
  } else {
    const list =
      disease === "DIABETES"
        ? [
            "HighBP",
            "HighChol",
            "CholCheck",
            "BMI",
            "Smoker",
            "Stroke",
            "HeartDiseaseorAttack",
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
            "Sex",
            "Age",
            "Education",
            "Income",
          ]
        : [
            "HighChol",
            "CholCheck",
            "BMI",
            "Smoker",
            "Stroke",
            "HeartDiseaseorAttack",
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
            "Sex",
            "Age",
            "Education",
            "Income",
            "Diabetes_binary",
          ];
    for (const f of list) features[f] = 0;
    features.BMI = 28;
    features.Age = 7;
    features.Sex = 1;
  }
  return {
    modelId: modelId as FeatureExtractionResult["modelId"],
    disease,
    features,
    traces: Object.entries(features).map(([feature, value]) => ({
      feature,
      status: "AVAILABLE" as const,
      value,
      source: "test-fixture",
    })),
    missingFeatures: [],
  };
}

describe("Phase 4H unit helpers", () => {
  it("derives age and BRFSS buckets deterministically", () => {
    const years = ageYearsAt(
      new Date("1970-06-15T00:00:00.000Z"),
      new Date("2026-09-15T00:00:00.000Z"),
    );
    expect(years).toBe(56);
    expect(brfssAgeBucket(56)).toBe(8);
    expect(brfssAgeBucket(80)).toBe(13);
  });

  it("maps binary classification to LOW/HIGH", () => {
    expect(mapBinaryToRiskClassification(0)).toBe("LOW");
    expect(mapBinaryToRiskClassification(1)).toBe("HIGH");
  });

  it("requires explicit CVD model selection", () => {
    const cvd = resolveModelsForDisease("CARDIOVASCULAR_DISEASE", undefined);
    expect(cvd.ok).toBe(false);
    if (!cvd.ok) expect(cvd.code).toBe("RISK_CVD_MODEL_REQUIRED");

    const diabetes = resolveModelsForDisease("DIABETES", undefined);
    expect(diabetes.ok).toBe(true);
    if (diabetes.ok) expect(diabetes.models).toEqual([MODEL_IDS.LR_DIABETES]);
  });

  it("validates ML response contract", () => {
    const ok = validateMlPredictResponse(
      {
        model_id: "LR-DIABETES-001",
        algorithm: "logistic_regression",
        disease: "diabetes",
        risk_probability: 0.71,
        risk_class: 1,
        threshold: 0.5,
        feature_schema_version: "0.1.0-research",
        preprocessing_version: "phase4b-0.1.0",
        prediction_type: "model_estimated_risk_classification",
        clinical_boundary: "decision support",
        correlation_id: "abc",
      },
      "LR-DIABETES-001",
      "diabetes",
    );
    expect(ok.risk_probability).toBe(0.71);
  });
});

describe.runIf(runDb)("Phase 4H risk assessment API (database)", () => {
  let facilityA = "";
  let facilityB = "";
  let clinicianToken = "";
  let nurseToken = "";
  let outsiderToken = "";
  let patientId = "";
  let encounterId = "";

  beforeAll(async () => {
    if (!process.env.AUTH_SECRET || process.env.AUTH_SECRET.length < 32) {
      process.env.AUTH_SECRET = "phase4h-test-auth-secret-value-32chars-min";
    }

    const province = await prisma.province.upsert({
      where: { code: "P4H" },
      update: {},
      create: { code: "P4H", name: "Phase4H Province" },
    });
    const district = await prisma.district.upsert({
      where: { provinceId_code: { provinceId: province.id, code: "P4H-D" } },
      update: {},
      create: { provinceId: province.id, code: "P4H-D", name: "Phase4H District" },
    });
    const facA = await prisma.facility.upsert({
      where: { code: "P4H-FAC-A" },
      update: {},
      create: { districtId: district.id, code: "P4H-FAC-A", name: "Phase4H Facility A" },
    });
    const facB = await prisma.facility.upsert({
      where: { code: "P4H-FAC-B" },
      update: {},
      create: { districtId: district.id, code: "P4H-FAC-B", name: "Phase4H Facility B" },
    });
    facilityA = facA.id;
    facilityB = facB.id;

    const clinicianRole = await prisma.role.upsert({
      where: { code: "PHASE4H_CLINICIAN" },
      update: {},
      create: { code: "PHASE4H_CLINICIAN", name: "Phase4H Clinician", isSystem: true },
    });
    const nurseRole = await prisma.role.upsert({
      where: { code: "PHASE4H_NURSE" },
      update: {},
      create: { code: "PHASE4H_NURSE", name: "Phase4H Nurse", isSystem: true },
    });
    await attachPermissions(clinicianRole.id, RISK_PERMISSIONS);
    await attachPermissions(nurseRole.id, NURSE_PERMISSIONS);

    const passwordHash = await hashPassword(password);
    const clinician = await prisma.user.upsert({
      where: { email: clinicianEmail },
      update: { passwordHash, status: UserStatus.ACTIVE, firstName: "Phase4H", lastName: "Clinician" },
      create: {
        email: clinicianEmail,
        passwordHash,
        firstName: "Phase4H",
        lastName: "Clinician",
        status: UserStatus.ACTIVE,
      },
    });
    const nurse = await prisma.user.upsert({
      where: { email: nurseEmail },
      update: { passwordHash, status: UserStatus.ACTIVE, firstName: "Phase4H", lastName: "Nurse" },
      create: {
        email: nurseEmail,
        passwordHash,
        firstName: "Phase4H",
        lastName: "Nurse",
        status: UserStatus.ACTIVE,
      },
    });
    const outsider = await prisma.user.upsert({
      where: { email: outsiderEmail },
      update: { passwordHash, status: UserStatus.ACTIVE, firstName: "Phase4H", lastName: "Outsider" },
      create: {
        email: outsiderEmail,
        passwordHash,
        firstName: "Phase4H",
        lastName: "Outsider",
        status: UserStatus.ACTIVE,
      },
    });

    await prisma.userRole.upsert({
      where: { userId_roleId: { userId: clinician.id, roleId: clinicianRole.id } },
      update: {},
      create: { userId: clinician.id, roleId: clinicianRole.id },
    });
    await prisma.userRole.upsert({
      where: { userId_roleId: { userId: nurse.id, roleId: nurseRole.id } },
      update: {},
      create: { userId: nurse.id, roleId: nurseRole.id },
    });
    await prisma.userRole.upsert({
      where: { userId_roleId: { userId: outsider.id, roleId: clinicianRole.id } },
      update: {},
      create: { userId: outsider.id, roleId: clinicianRole.id },
    });
    await prisma.userFacility.upsert({
      where: { userId_facilityId: { userId: clinician.id, facilityId: facilityA } },
      update: {},
      create: { userId: clinician.id, facilityId: facilityA },
    });
    await prisma.userFacility.upsert({
      where: { userId_facilityId: { userId: nurse.id, facilityId: facilityA } },
      update: {},
      create: { userId: nurse.id, facilityId: facilityA },
    });
    await prisma.userFacility.upsert({
      where: { userId_facilityId: { userId: outsider.id, facilityId: facilityB } },
      update: {},
      create: { userId: outsider.id, facilityId: facilityB },
    });

    clinicianToken = await createSessionToken({ sub: clinician.id, email: clinician.email });
    nurseToken = await createSessionToken({ sub: nurse.id, email: nurse.email });
    outsiderToken = await createSessionToken({ sub: outsider.id, email: outsider.email });

    const patient = await prisma.patient.create({
      data: {
        firstName: "Risk",
        surname: "Patient",
        sex: "MALE",
        dateOfBirth: new Date("1975-01-01T00:00:00.000Z"),
        registeredFacilityId: facilityA,
        isActive: true,
        identifiers: {
          create: {
            identifierType: "FACILITY_MRN",
            identifierValue: `4H-MRN-${Date.now()}`,
            facilityId: facilityA,
          },
        },
      },
    });
    patientId = patient.id;

    const encounter = await prisma.encounter.create({
      data: {
        patientId,
        facilityId: facilityA,
        encounterType: "OUTPATIENT",
        status: "IN_PROGRESS",
        encounterAt: new Date("2026-09-10T10:00:00.000Z"),
        createdById: clinician.id,
      },
    });
    encounterId = encounter.id;

    setFeatureExtractionImpl(async (_patientId, modelId) => mockCompleteFeatures(modelId));
    setMlPredictImpl(async (request, expectedDisease) =>
      validateMlPredictResponse(
        {
          model_id: request.model_id,
          algorithm: request.model_id.startsWith("DT")
            ? "decision_tree"
            : "logistic_regression",
          disease: expectedDisease,
          risk_probability: 0.62,
          risk_class: 1,
          threshold: 0.5,
          model_version: "0.1.0-phase4h-test",
          feature_schema_version: "0.1.0-research",
          preprocessing_version: "phase4b-0.1.0",
          prediction_type: "model_estimated_risk_classification",
          clinical_boundary: "Decision-support only",
          correlation_id: `corr-${request.model_id}`,
        },
        request.model_id,
        expectedDisease,
      ),
    );
  }, 60_000);

  afterAll(async () => {
    setFeatureExtractionImpl(null);
    setMlPredictImpl(null);
    if (patientId) {
      await prisma.riskPrediction.deleteMany({ where: { patientId } });
      await prisma.riskAssessmentDisease.deleteMany({
        where: { riskAssessment: { patientId } },
      });
      await prisma.riskAssessment.deleteMany({ where: { patientId } });
      await prisma.encounter.deleteMany({ where: { patientId } });
      await prisma.patientIdentifier.deleteMany({ where: { patientId } });
      await prisma.patient.deleteMany({ where: { id: patientId } });
    }
  });

  it("rejects unauthenticated create", async () => {
    const response = await createRiskAssessmentRoute(
      new Request("http://localhost/api/v1/risk-assessments", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ patientId, diseases: ["DIABETES"] }),
      }),
    );
    expect(response.status).toBe(401);
  });

  it("rejects insufficient permission", async () => {
    const response = await createRiskAssessmentRoute(
      new Request("http://localhost/api/v1/risk-assessments", {
        method: "POST",
        headers: { "content-type": "application/json", ...cookieHeader(nurseToken) },
        body: JSON.stringify({ patientId, diseases: ["DIABETES"] }),
      }),
    );
    expect(response.status).toBe(403);
  });

  it("rejects outsider facility access as not found", async () => {
    const response = await createRiskAssessmentRoute(
      new Request("http://localhost/api/v1/risk-assessments", {
        method: "POST",
        headers: { "content-type": "application/json", ...cookieHeader(outsiderToken) },
        body: JSON.stringify({ patientId, diseases: ["DIABETES"] }),
      }),
    );
    expect(response.status).toBe(404);
  });

  it("rejects invalid disease selection and CVD without explicit model", async () => {
    const zero = await createRiskAssessmentRoute(
      new Request("http://localhost/api/v1/risk-assessments", {
        method: "POST",
        headers: { "content-type": "application/json", ...cookieHeader(clinicianToken) },
        body: JSON.stringify({ patientId, diseases: [] }),
      }),
    );
    expect(zero.status).toBe(400);

    const cvd = await createRiskAssessmentRoute(
      new Request("http://localhost/api/v1/risk-assessments", {
        method: "POST",
        headers: { "content-type": "application/json", ...cookieHeader(clinicianToken) },
        body: JSON.stringify({ patientId, diseases: ["CARDIOVASCULAR_DISEASE"] }),
      }),
    );
    expect(cvd.status).toBe(400);
    expect((await cvd.json()).code).toBe("RISK_CVD_MODEL_REQUIRED");
  });

  it("rejects client-supplied threshold/probability", async () => {
    const response = await createRiskAssessmentRoute(
      new Request("http://localhost/api/v1/risk-assessments", {
        method: "POST",
        headers: { "content-type": "application/json", ...cookieHeader(clinicianToken) },
        body: JSON.stringify({
          patientId,
          diseases: ["DIABETES"],
          threshold: 0.1,
          probabilityScore: 0.99,
        }),
      }),
    );
    expect(response.status).toBe(400);
  });

  it("creates assessment with persisted predictions (mocked ML + features)", async () => {
    const idempotencyKey = "11111111-1111-4111-8111-111111111111";
    const response = await createRiskAssessmentRoute(
      new Request("http://localhost/api/v1/risk-assessments", {
        method: "POST",
        headers: { "content-type": "application/json", ...cookieHeader(clinicianToken) },
        body: JSON.stringify({
          patientId,
          encounterId,
          diseases: ["DIABETES"],
          idempotencyKey,
        }),
      }),
    );
    expect(response.status).toBe(201);
    const body = await response.json();
    expect(body.assessment.status).toBe("COMPLETED");
    expect(body.assessment.predictions[0].modelName).toBe("LR-DIABETES-001");
    expect(body.assessment.predictions[0].probabilityScore).toBe(0.62);
    expect(body.assessment.predictions[0].riskClassification).toBe("HIGH");
    expect(body.clinicalDisclaimer).toMatch(/not a confirmed medical diagnosis/i);
    expect(JSON.stringify(body)).not.toContain("model.joblib");

    const replay = await createRiskAssessmentRoute(
      new Request("http://localhost/api/v1/risk-assessments", {
        method: "POST",
        headers: { "content-type": "application/json", ...cookieHeader(clinicianToken) },
        body: JSON.stringify({
          patientId,
          encounterId,
          diseases: ["DIABETES"],
          idempotencyKey,
        }),
      }),
    );
    expect(replay.status).toBe(200);
    expect((await replay.json()).assessment.id).toBe(body.assessment.id);

    const detail = await getRiskAssessmentRoute(
      new Request(`http://localhost/api/v1/risk-assessments/${body.assessment.id}`, {
        headers: cookieHeader(clinicianToken),
      }),
      { params: Promise.resolve({ id: body.assessment.id }) },
    );
    expect(detail.status).toBe(200);

    const list = await listPatientRiskAssessmentsRoute(
      new Request(`http://localhost/api/v1/patients/${patientId}/risk-assessments`, {
        headers: cookieHeader(clinicianToken),
      }),
      { params: Promise.resolve({ id: patientId }) },
    );
    expect(list.status).toBe(200);
  });

  it("returns RISK_MISSING_FEATURES when EMR features are incomplete", async () => {
    setFeatureExtractionImpl(async (_patientId, modelId) => ({
      modelId: modelId as FeatureExtractionResult["modelId"],
      disease: "DIABETES",
      features: null,
      traces: [{ feature: "Smoker", status: "NOT_MAPPABLE", reason: "unavailable" }],
      missingFeatures: ["Smoker", "Fruits"],
    }));

    const response = await createRiskAssessmentRoute(
      new Request("http://localhost/api/v1/risk-assessments", {
        method: "POST",
        headers: { "content-type": "application/json", ...cookieHeader(clinicianToken) },
        body: JSON.stringify({ patientId, diseases: ["DIABETES"] }),
      }),
    );
    expect(response.status).toBe(422);
    expect((await response.json()).code).toBe("RISK_MISSING_FEATURES");

    setFeatureExtractionImpl(async (_patientId, modelId) => mockCompleteFeatures(modelId));
  });

  it("creates CVD assessment only with explicit candidate model", async () => {
    const response = await createRiskAssessmentRoute(
      new Request("http://localhost/api/v1/risk-assessments", {
        method: "POST",
        headers: { "content-type": "application/json", ...cookieHeader(clinicianToken) },
        body: JSON.stringify({
          patientId,
          diseases: ["CARDIOVASCULAR_DISEASE"],
          models: { CARDIOVASCULAR_DISEASE: ["LR-CVD-001"] },
        }),
      }),
    );
    expect(response.status).toBe(201);
    expect((await response.json()).assessment.predictions[0].modelName).toBe("LR-CVD-001");
  });
});
