/**
 * TEST DATA ONLY — fictional AfriCare development facilities.
 * These are not official Zimbabwean health facilities.
 * SYN6M synthetic clinical rows remain limited to AFRI-DEMO-01.
 */

export const DEMO_PROVINCE = {
  code: "HAR",
  name: "Harare",
} as const;

export const DEMO_DISTRICTS = [
  { code: "HRE-CEN", name: "Harare Central" },
  /** Extra district so district-level surveillance can differ across demonstration clinics. */
  { code: "HRE-EAST", name: "Harare East Demonstration" },
] as const;

export type DemoFacilityDefinition = {
  code: string;
  name: string;
  districtCode: (typeof DEMO_DISTRICTS)[number]["code"];
  facilityType: "clinic";
};

/** Existing primary and secondary clinics plus four additional demonstration clinics. */
export const DEMO_FACILITIES: readonly DemoFacilityDefinition[] = [
  {
    code: "AFRI-DEMO-01",
    name: "AfriCare Demo Clinic",
    districtCode: "HRE-CEN",
    facilityType: "clinic",
  },
  {
    code: "AFRI-DEMO-02",
    name: "AfriCare Second Clinic",
    districtCode: "HRE-CEN",
    facilityType: "clinic",
  },
  {
    code: "AFRI-DEMO-03",
    name: "Northridge Demonstration Clinic",
    districtCode: "HRE-CEN",
    facilityType: "clinic",
  },
  {
    code: "AFRI-DEMO-04",
    name: "Hillcrest Demonstration Surgery",
    districtCode: "HRE-CEN",
    facilityType: "clinic",
  },
  {
    code: "AFRI-DEMO-05",
    name: "Riverside Demonstration Polyclinic",
    districtCode: "HRE-EAST",
    facilityType: "clinic",
  },
  {
    code: "AFRI-DEMO-06",
    name: "Lakeside Demonstration Clinic",
    districtCode: "HRE-EAST",
    facilityType: "clinic",
  },
] as const;

/** Facility that hosts the SYN6M six-month synthetic dataset. */
export const SYNTHETIC_HOST_FACILITY_CODE = "AFRI-DEMO-01";

/** The four clinics added for multi-site demonstration (beyond 01 and 02). */
export const ADDITIONAL_DEMO_FACILITY_CODES = [
  "AFRI-DEMO-03",
  "AFRI-DEMO-04",
  "AFRI-DEMO-05",
  "AFRI-DEMO-06",
] as const;

/**
 * Extra facility memberships beyond the primary AFRI-DEMO-01 assignment.
 * Primary membership is always AFRI-DEMO-01 for every development user.
 */
export function extraFacilityCodesForUser(email: string): readonly string[] {
  switch (email) {
    case "admin@africare.local":
    case "publichealth@africare.local":
      return DEMO_FACILITIES.map((facility) => facility.code).filter((code) => code !== SYNTHETIC_HOST_FACILITY_CODE);
    case "clinician@africare.local":
      // Multi-facility care without granting every demonstration clinic.
      return ["AFRI-DEMO-02", "AFRI-DEMO-03"];
    default:
      return [];
  }
}
