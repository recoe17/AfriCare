import { afterAll, describe, expect, it } from "vitest";

import { prisma } from "@/lib/db/prisma";

const runDbTests = process.env.RUN_DB_TESTS === "1" || process.env.DATABASE_URL?.includes("localhost");

describe.runIf(runDbTests)("Phase 1A database connectivity", () => {
  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("connects and can query provinces", async () => {
    const count = await prisma.province.count();
    expect(count).toBeGreaterThanOrEqual(0);
  });

  it("exposes all Phase 1A model delegates", () => {
    const delegates = [
      prisma.province,
      prisma.district,
      prisma.facility,
      prisma.user,
      prisma.role,
      prisma.permission,
      prisma.userRole,
      prisma.rolePermission,
      prisma.userFacility,
      prisma.patient,
      prisma.patientIdentifier,
      prisma.encounter,
      prisma.vitalSign,
      prisma.diagnosis,
      prisma.medication,
      prisma.patientAllergy,
      prisma.laboratoryResult,
      prisma.riskAssessment,
      prisma.riskAssessmentDisease,
      prisma.riskPrediction,
      prisma.surveillanceCase,
      prisma.surveillanceAlert,
      prisma.auditLog,
    ];
    expect(delegates).toHaveLength(23);
    for (const d of delegates) {
      expect(d).toBeDefined();
    }
  });

  it("has partial unique indexes for patient identifiers", async () => {
    const rows = await prisma.$queryRaw<Array<{ indexname: string }>>`
      SELECT indexname
      FROM pg_indexes
      WHERE tablename = 'patient_identifiers'
        AND indexname LIKE 'patient_identifiers_%'
    `;
    const names = rows.map((r) => r.indexname);
    expect(names).toEqual(
      expect.arrayContaining([
        "patient_identifiers_facility_mrn_unique",
        "patient_identifiers_national_id_unique",
        "patient_identifiers_other_per_patient_unique",
      ]),
    );
  });
});
