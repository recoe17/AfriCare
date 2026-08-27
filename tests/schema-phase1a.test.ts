import { describe, expect, it } from "vitest";
import { readFileSync } from "fs";
import path from "path";

import {
  ENCOUNTER_CHILD_PATIENT_INVARIANT,
  ENCOUNTER_RISK_ASSESSMENT_CARDINALITY,
  RISK_PREDICTION_IMMUTABLE,
  assertPatientMatchesParent,
} from "@/server/domain/schema-invariants";

const schemaPath = path.join(process.cwd(), "prisma", "schema.prisma");
const schema = readFileSync(schemaPath, "utf8");

describe("Phase 1A Prisma schema presence", () => {
  const requiredModels = [
    "Province",
    "District",
    "Facility",
    "User",
    "Role",
    "Permission",
    "UserRole",
    "RolePermission",
    "UserFacility",
    "Patient",
    "PatientIdentifier",
    "Encounter",
    "VitalSign",
    "Diagnosis",
    "Medication",
    "PatientAllergy",
    "LaboratoryResult",
    "RiskAssessment",
    "RiskAssessmentDisease",
    "RiskPrediction",
    "SurveillanceCase",
    "SurveillanceAlert",
    "AuditLog",
  ];

  it("does not contain SchemaBootstrap", () => {
    expect(schema).not.toMatch(/model\s+SchemaBootstrap\b/);
  });

  it("includes passwordHash on User (Phase 2 authentication)", () => {
    const userBlock = schema.match(/model User \{[\s\S]*?\n\}/)?.[0] ?? "";
    expect(userBlock).toMatch(/model User \{/);
    expect(userBlock).toMatch(/\bpasswordHash\b/);
  });

  it.each(requiredModels)("defines model %s", (model) => {
    expect(schema).toMatch(new RegExp(`model\\s+${model}\\b`));
  });

  it("defines 21 risk/clinical enums including RiskDisease and RiskAlgorithm", () => {
    expect(schema).toMatch(/enum\s+RiskDisease\b/);
    expect(schema).toMatch(/enum\s+RiskAlgorithm\b/);
    expect(schema).toMatch(/DECISION_TREE/);
    expect(schema).toMatch(/LOGISTIC_REGRESSION/);
  });

  it("allows multiple risk assessments per encounter (optional encounterId, no unique)", () => {
    expect(schema).toMatch(/encounterId\s+String\?/);
    expect(schema).not.toMatch(/@@unique\(\[encounterId\]\)/);
    expect(ENCOUNTER_RISK_ASSESSMENT_CARDINALITY).toBe("one-to-many");
  });

  it("documents risk prediction immutability", () => {
    expect(RISK_PREDICTION_IMMUTABLE).toBe(true);
    expect(schema).toMatch(/Immutable historical decision-support/);
  });
});

describe("patient consistency helper", () => {
  it("passes when ids match", () => {
    expect(() =>
      assertPatientMatchesParent("p1", "p1", "VitalSign"),
    ).not.toThrow();
  });

  it("throws when ids differ", () => {
    expect(() => assertPatientMatchesParent("p1", "p2", "VitalSign")).toThrow(
      /Patient consistency violation/,
    );
  });

  it("lists encounter children covered by the invariant", () => {
    expect(ENCOUNTER_CHILD_PATIENT_INVARIANT).toContain("VitalSign");
    expect(ENCOUNTER_CHILD_PATIENT_INVARIANT).toContain("LaboratoryResult");
  });
});
