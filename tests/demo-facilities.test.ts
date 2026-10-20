import { describe, expect, it } from "vitest";

import {
  ADDITIONAL_DEMO_FACILITY_CODES,
  DEMO_DISTRICTS,
  DEMO_FACILITIES,
  DEMO_PROVINCE,
  SYNTHETIC_HOST_FACILITY_CODE,
  extraFacilityCodesForUser,
} from "../prisma/demo-facilities";

describe("demonstration facilities catalogue", () => {
  it("keeps SYN6M hosted only at AFRI-DEMO-01", () => {
    expect(SYNTHETIC_HOST_FACILITY_CODE).toBe("AFRI-DEMO-01");
    expect(DEMO_FACILITIES.some((facility) => facility.code === SYNTHETIC_HOST_FACILITY_CODE)).toBe(true);
  });

  it("adds exactly four additional demonstration clinics with unique codes", () => {
    expect(ADDITIONAL_DEMO_FACILITY_CODES).toEqual([
      "AFRI-DEMO-03",
      "AFRI-DEMO-04",
      "AFRI-DEMO-05",
      "AFRI-DEMO-06",
    ]);
    const codes = DEMO_FACILITIES.map((facility) => facility.code);
    expect(new Set(codes).size).toBe(codes.length);
    expect(codes).toEqual(expect.arrayContaining([...ADDITIONAL_DEMO_FACILITY_CODES]));
    expect(DEMO_FACILITIES).toHaveLength(6);
  });

  it("places two clinics in a second demonstration district for surveillance contrast", () => {
    expect(DEMO_PROVINCE.code).toBe("HAR");
    expect(DEMO_DISTRICTS.map((district) => district.code)).toEqual(["HRE-CEN", "HRE-EAST"]);
    const east = DEMO_FACILITIES.filter((facility) => facility.districtCode === "HRE-EAST");
    expect(east.map((facility) => facility.code)).toEqual(["AFRI-DEMO-05", "AFRI-DEMO-06"]);
  });

  it("assigns broad access to admin and public health without granting all clinics to every role", () => {
    const adminExtras = extraFacilityCodesForUser("admin@africare.local");
    const publicHealthExtras = extraFacilityCodesForUser("publichealth@africare.local");
    const clinicianExtras = extraFacilityCodesForUser("clinician@africare.local");
    const nurseExtras = extraFacilityCodesForUser("nurse@africare.local");

    expect(adminExtras).toEqual(["AFRI-DEMO-02", "AFRI-DEMO-03", "AFRI-DEMO-04", "AFRI-DEMO-05", "AFRI-DEMO-06"]);
    expect(publicHealthExtras).toEqual(adminExtras);
    expect(clinicianExtras).toEqual(["AFRI-DEMO-02", "AFRI-DEMO-03"]);
    expect(nurseExtras).toEqual([]);
  });
});
