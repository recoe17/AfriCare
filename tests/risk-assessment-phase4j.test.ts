import { readFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { POST as createRiskAssessmentRoute } from "@/app/api/v1/risk-assessments/route";
import { GET as getRiskAssessmentRoute } from "@/app/api/v1/risk-assessments/[id]/route";
import { SESSION_COOKIE_NAME, PERMISSIONS } from "@/lib/auth/constants";
import { hashPassword } from "@/lib/auth/password";
import { createSessionToken } from "@/lib/auth/session";
import { FEATURE_COMPATIBILITY } from "@/lib/risk/feature-compatibility";
import {
  assertRiskCreateNotRateLimited,
  clearRiskCreateRateLimitsForTests,
  RiskRateLimitError,
} from "@/lib/risk/rate-limit";
import { prisma } from "@/lib/db/prisma";
import {
  MlApiClientError,
  setMlPredictImpl,
  validateMlPredictResponse,
} from "@/server/integrations/ml-api.client";
import {
  setFeatureExtractionImpl,
  type FeatureExtractionResult,
} from "@/server/services/risk-feature-extraction.service";

const runDb =
  process.env.RUN_DB_TESTS === "1" || process.env.DATABASE_URL?.includes("localhost");

function validBody(overrides: Record<string, unknown> = {}) {
  return {
    model_id: "LR-DIABETES-001",
    algorithm: "logistic_regression",
    disease: "diabetes",
    risk_probability: 0.62,
    risk_class: 1,
    threshold: 0.5,
    feature_schema_version: "0.1.0-research",
    preprocessing_version: "phase4b-0.1.0",
    prediction_type: "model_estimated_risk_classification",
    correlation_id: "corr-4j",
    ...overrides,
  };
}

describe("Phase 4J response integrity", () => {
  it("accepts a consistent registered-model response", () => {
    const parsed = validateMlPredictResponse(validBody(), "LR-DIABETES-001", "diabetes");
    expect(parsed.risk_class).toBe(1);
    expect(parsed.algorithm).toBe("logistic_regression");
  });

  it("rejects algorithm mismatch, path fields, and class/threshold inconsistency", () => {
    expect(() =>
      validateMlPredictResponse(validBody({ algorithm: "decision_tree" }), "LR-DIABETES-001", "diabetes"),
    ).toThrow(/algorithm/i);
    expect(() =>
      validateMlPredictResponse(validBody({ artifact_path: "ml/models/x.joblib" }), "LR-DIABETES-001", "diabetes"),
    ).toThrow(/path/i);
    expect(() =>
      validateMlPredictResponse(validBody({ risk_probability: 0.2, risk_class: 1 }), "LR-DIABETES-001", "diabetes"),
    ).toThrow(/classification/i);
    expect(() =>
      validateMlPredictResponse(validBody({ threshold: 1.5 }), "LR-DIABETES-001", "diabetes"),
    ).toThrow(/threshold/i);
    expect(() =>
      validateMlPredictResponse(validBody({ model_id: "../etc/passwd" }), "../etc/passwd", "diabetes"),
    ).toThrow(/algorithm/i);
  });

  it("rate-limits repeated create attempts for one user", () => {
    clearRiskCreateRateLimitsForTests();
    for (let i = 0; i < 30; i += 1) {
      assertRiskCreateNotRateLimited("phase4j-user");
    }
    expect(() => assertRiskCreateNotRateLimited("phase4j-user")).toThrow(RiskRateLimitError);
    clearRiskCreateRateLimitsForTests();
  });
});

describe("Phase 4J feature compatibility", () => {
  it("records that no disease has a safe full mapping onto the registered schema", () => {
    expect(FEATURE_COMPATIBILITY).toHaveLength(3);
    for (const disease of FEATURE_COMPATIBILITY) {
      expect(disease.safeFullMapping).toBe(false);
      expect(disease.blockedFeatures.length).toBeGreaterThan(0);
      expect(disease.nextStep.toLowerCase()).not.toContain("zimbabwe clinical valid");
    }
    const diabetes = FEATURE_COMPATIBILITY.find((item) => item.disease === "DIABETES");
    expect(diabetes?.blockedFeatures.map((item) => item.feature)).toContain("Smoker");
    const hypertension = FEATURE_COMPATIBILITY.find((item) => item.disease === "HYPERTENSION");
    expect(hypertension?.blockedFeatures.map((item) => item.feature)).toContain("HighBP");
    const cvd = FEATURE_COMPATIBILITY.find((item) => item.disease === "CARDIOVASCULAR_DISEASE");
    expect(cvd?.blockedFeatures.map((item) => item.feature)).toEqual(
      expect.arrayContaining(["cp", "thalach", "ca", "thal"]),
    );
  });

  it("keeps the ML service token out of clinician UI source", () => {
    const files = [
      "components/risk/patient-risk-section.tsx",
      "components/risk/risk-assessment-results.tsx",
      "app/patients/[id]/page.tsx",
      "app/patients/[id]/risk-assessments/[assessmentId]/page.tsx",
    ];
    for (const file of files) {
      const source = readFileSync(file, "utf8");
      expect(source).not.toContain("ML_API_SERVICE_TOKEN");
      expect(source).not.toContain("X-ML-Service-Token");
      expect(source).not.toContain("localhost:8000");
    }
  });
});

describe.skipIf(!runDb)("Phase 4J persistence safety (database)", () => {
  const email = "phase4j.clinician@africare.local";
  let token = "";
  let patientId = "";
  let facilityId = "";
  let calls = 0;

  beforeAll(async () => {
    const province = await prisma.province.upsert({
      where: { code: "P4J" },
      update: {},
      create: { code: "P4J", name: "Phase4J Province" },
    });
    const district = await prisma.district.upsert({
      where: { provinceId_code: { provinceId: province.id, code: "P4J-D" } },
      update: {},
      create: { provinceId: province.id, code: "P4J-D", name: "Phase4J District" },
    });
    const facility = await prisma.facility.upsert({
      where: { code: "P4J-FAC" },
      update: {},
      create: { districtId: district.id, code: "P4J-FAC", name: "Phase4J Facility" },
    });
    facilityId = facility.id;
    const role = await prisma.role.upsert({
      where: { code: "PHASE4J_CLINICIAN" },
      update: {},
      create: { code: "PHASE4J_CLINICIAN", name: "Phase4J Clinician", isSystem: true },
    });
    for (const code of [
      PERMISSIONS.PATIENT_READ,
      PERMISSIONS.RISK_ASSESSMENT_READ,
      PERMISSIONS.RISK_ASSESSMENT_CREATE,
      PERMISSIONS.AUTH_SESSION_READ,
    ]) {
      const permission = await prisma.permission.upsert({
        where: { code },
        update: {},
        create: { code, name: code },
      });
      await prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId: role.id, permissionId: permission.id } },
        update: {},
        create: { roleId: role.id, permissionId: permission.id },
      });
    }
    const passwordHash = await hashPassword("AfriCare-Phase4J-Test-Password!");
    const user = await prisma.user.upsert({
      where: { email },
      update: { passwordHash, status: "ACTIVE" },
      create: {
        email,
        passwordHash,
        firstName: "Phase4J",
        lastName: "Clinician",
        status: "ACTIVE",
      },
    });
    await prisma.userRole.upsert({
      where: { userId_roleId: { userId: user.id, roleId: role.id } },
      update: {},
      create: { userId: user.id, roleId: role.id },
    });
    await prisma.userFacility.upsert({
      where: { userId_facilityId: { userId: user.id, facilityId } },
      update: {},
      create: { userId: user.id, facilityId },
    });
    token = await createSessionToken({ sub: user.id, email: user.email });
    const patient = await prisma.patient.create({
      data: {
        firstName: "Gap",
        surname: "Patient",
        sex: "FEMALE",
        dateOfBirth: new Date("1982-04-04T00:00:00.000Z"),
        registeredFacilityId: facilityId,
        isActive: true,
        identifiers: {
          create: {
            identifierType: "FACILITY_MRN",
            identifierValue: `4J-MRN-${Date.now()}`,
            facilityId,
          },
        },
      },
    });
    patientId = patient.id;
    clearRiskCreateRateLimitsForTests();
  }, 60_000);

  afterAll(async () => {
    setFeatureExtractionImpl(null);
    setMlPredictImpl(null);
    clearRiskCreateRateLimitsForTests();
    if (patientId) {
      await prisma.riskPrediction.deleteMany({ where: { patientId } });
      await prisma.riskAssessmentDisease.deleteMany({
        where: { riskAssessment: { patientId } },
      });
      await prisma.riskAssessment.deleteMany({ where: { patientId } });
      await prisma.patientIdentifier.deleteMany({ where: { patientId } });
      await prisma.patient.deleteMany({ where: { id: patientId } });
    }
  });

  it("does not call the model or persist when the chart cannot supply the research schema", async () => {
    calls = 0;
    setFeatureExtractionImpl(null);
    setMlPredictImpl(async () => {
      calls += 1;
      throw new Error("ML must not be called");
    });
    const response = await createRiskAssessmentRoute(
      new Request("http://localhost/api/v1/risk-assessments", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          cookie: `${SESSION_COOKIE_NAME}=${token}`,
        },
        body: JSON.stringify({ patientId, diseases: ["DIABETES"] }),
      }),
    );
    const body = (await response.json()) as { code?: string; details?: { missingFeatures?: string[] } };
    expect(response.status).toBe(422);
    expect(body.code).toBe("RISK_MISSING_FEATURES");
    expect(body.details?.missingFeatures).toContain("Smoker");
    expect(calls).toBe(0);
    expect(await prisma.riskAssessment.count({ where: { patientId } })).toBe(0);
  });

  it("rolls back when a later model response is invalid", async () => {
    setFeatureExtractionImpl(async (_patientId, modelId) => {
      const disease = modelId.includes("HYPERTENSION") ? "HYPERTENSION" : "DIABETES";
      return {
        modelId,
        disease,
        features: { Age: 9 },
        traces: [],
        missingFeatures: [],
      } as FeatureExtractionResult;
    });
    setMlPredictImpl(async (request, expectedDisease) => {
      if (request.model_id.includes("HYPERTENSION")) {
        throw new MlApiClientError("ML response could not be verified.", 502, "RISK_ML_RESPONSE_INVALID");
      }
      return validateMlPredictResponse(validBody({ disease: expectedDisease, model_id: request.model_id }), request.model_id, expectedDisease);
    });

    const response = await createRiskAssessmentRoute(
      new Request("http://localhost/api/v1/risk-assessments", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          cookie: `${SESSION_COOKIE_NAME}=${token}`,
        },
        body: JSON.stringify({
          patientId,
          diseases: ["DIABETES", "HYPERTENSION"],
        }),
      }),
    );
    expect(response.status).toBe(502);
    expect(await prisma.riskAssessment.count({ where: { patientId } })).toBe(0);
    expect(await prisma.riskPrediction.count({ where: { patientId } })).toBe(0);
  });

  it("retrieves a saved assessment without a second inference call", async () => {
    calls = 0;
    setFeatureExtractionImpl(async (_patientId, modelId) => ({
      modelId,
      disease: "DIABETES",
      features: { Age: 9 },
      traces: [],
      missingFeatures: [],
    } as FeatureExtractionResult));
    setMlPredictImpl(async (request, expectedDisease) => {
      calls += 1;
      return validateMlPredictResponse(
        validBody({ model_id: request.model_id, disease: expectedDisease }),
        request.model_id,
        expectedDisease,
      );
    });
    const created = await createRiskAssessmentRoute(
      new Request("http://localhost/api/v1/risk-assessments", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          cookie: `${SESSION_COOKIE_NAME}=${token}`,
        },
        body: JSON.stringify({ patientId, diseases: ["DIABETES"] }),
      }),
    );
    expect(created.status).toBe(201);
    const createdBody = (await created.json()) as { assessment: { id: string } };
    const before = calls;
    const detail = await getRiskAssessmentRoute(
      new Request(`http://localhost/api/v1/risk-assessments/${createdBody.assessment.id}`, {
        headers: { cookie: `${SESSION_COOKIE_NAME}=${token}` },
      }),
      { params: Promise.resolve({ id: createdBody.assessment.id }) },
    );
    const detailBody = (await detail.json()) as { assessment: Record<string, unknown> };
    expect(detail.status).toBe(200);
    expect(calls).toBe(before);
    expect(JSON.stringify(detailBody)).not.toContain("featureSnapshot");
    expect(JSON.stringify(detailBody)).not.toContain("joblib");
    expect(detailBody.assessment.predictions).toBeTruthy();
  });
});
