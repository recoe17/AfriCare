import { describe, expect, it } from "vitest";

import { buildFacilityMrnCandidate } from "@/lib/patients/mrn";
import { createPatientSchema, listPatientsQuerySchema } from "@/lib/validation/patient";

describe("facility MRN generation", () => {
  it("builds facility-scoped MRNs without using personal attributes", () => {
    const mrn = buildFacilityMrnCandidate("AFRI-DEMO-01", new Date("2026-09-14T12:00:00Z"));
    expect(mrn.startsWith("AFRI-DEMO-01-260914-")).toBe(true);
    expect(mrn).toMatch(/^AFRI-DEMO-01-260914-[A-F0-9]{6}$/);
  });

  it("produces distinct candidates", () => {
    const a = buildFacilityMrnCandidate("AFRI-DEMO-01");
    const b = buildFacilityMrnCandidate("AFRI-DEMO-01");
    expect(a).not.toEqual(b);
  });
});

describe("createPatientSchema", () => {
  it("rejects future date of birth", () => {
    const result = createPatientSchema.safeParse({
      firstName: "Ada",
      surname: "Moyo",
      dateOfBirth: "2099-01-01",
      sex: "FEMALE",
      registeredFacilityId: "11111111-1111-4111-8111-111111111111",
    });
    expect(result.success).toBe(false);
  });

  it("accepts valid registration payload", () => {
    const result = createPatientSchema.safeParse({
      firstName: "Ada",
      surname: "Moyo",
      dateOfBirth: "1990-05-01",
      sex: "FEMALE",
      registeredFacilityId: "11111111-1111-4111-8111-111111111111",
      phone: "+263771234567",
    });
    expect(result.success).toBe(true);
  });
});

describe("listPatientsQuerySchema scoring", () => {
  it("defaults to all and accepts ready and missing", () => {
    expect(listPatientsQuerySchema.parse({}).scoring).toBe("all");
    expect(listPatientsQuerySchema.parse({ scoring: "ready" }).scoring).toBe("ready");
    expect(listPatientsQuerySchema.parse({ scoring: "missing" }).scoring).toBe("missing");
  });
});
