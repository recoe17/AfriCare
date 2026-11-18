/**
 * TEST DATA ONLY.
 * Deterministic multi-clinic companion plan for AFRI-DEMO-02…06.
 * Separate from SYN6M. These rows are not official Zimbabwean health data
 * and not real patients. No national ID numbers are produced.
 */

import { fictionalPatientName } from "./synthetic-clinic-plan";

export const MULTI_CLINIC_MARKER = "SYNMC";
export const MULTI_CLINIC_CONFIRM = "AFRI-DEMO-MULTI";
export const MULTI_CLINIC_NOTICE =
  "TEST DATA ONLY SYNMC. Synthetic AfriCare multi-clinic development record. Not a real person, not a real patient, and not official Zimbabwean health data.";
export const MULTI_CLINIC_RANGE_START = "2026-04-01";
export const MULTI_CLINIC_RANGE_END = "2026-09-30";
export const MULTI_CLINIC_DUPLICATE_IDENTIFIER = "SYNMC-DUPLICATE-CHECK";

/** Companion facilities only. AFRI-DEMO-01 / SYN6M are intentionally excluded. */
export const MULTI_CLINIC_FACILITY_PLANS = [
  {
    code: "AFRI-DEMO-02",
    districtCode: "HRE-CEN",
    patients: 12,
    encounters: 24,
    cholera: 4,
    choleraDiscarded: 1,
    typhoid: 5,
    typhoidDiscarded: 1,
  },
  {
    code: "AFRI-DEMO-03",
    districtCode: "HRE-CEN",
    patients: 10,
    encounters: 20,
    cholera: 3,
    choleraDiscarded: 0,
    typhoid: 4,
    typhoidDiscarded: 1,
  },
  {
    code: "AFRI-DEMO-04",
    districtCode: "HRE-CEN",
    patients: 8,
    encounters: 16,
    cholera: 2,
    choleraDiscarded: 0,
    typhoid: 3,
    typhoidDiscarded: 0,
  },
  {
    code: "AFRI-DEMO-05",
    districtCode: "HRE-EAST",
    patients: 14,
    encounters: 28,
    cholera: 6,
    choleraDiscarded: 1,
    typhoid: 7,
    typhoidDiscarded: 1,
  },
  {
    code: "AFRI-DEMO-06",
    districtCode: "HRE-EAST",
    patients: 10,
    encounters: 20,
    cholera: 4,
    choleraDiscarded: 1,
    typhoid: 5,
    typhoidDiscarded: 1,
  },
] as const;

export type MultiClinicFacilityCode = (typeof MULTI_CLINIC_FACILITY_PLANS)[number]["code"];

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/**
 * Cleanup filters use PostgreSQL UUID columns (`registered_facility_id`, `facility_id`).
 * Pass facility primary keys — never readable codes such as AFRI-DEMO-02.
 */
export function companionFacilityIdsForCleanup(
  facilities: Iterable<{ id: string; code?: string }>,
): string[] {
  const ids: string[] = [];
  for (const facility of facilities) {
    if (!UUID_RE.test(facility.id)) {
      throw new Error(
        `Expected a facility UUID for multi-clinic cleanup, received "${facility.id}"${
          facility.code ? ` (code ${facility.code})` : ""
        }. Do not pass facility codes into UUID filters.`,
      );
    }
    ids.push(facility.id);
  }
  if (ids.length === 0) {
    throw new Error("Multi-clinic cleanup requires at least one facility UUID.");
  }
  return ids;
}

const MONTHS = [
  { month: "2026-04", days: 30 },
  { month: "2026-05", days: 31 },
  { month: "2026-06", days: 30 },
  { month: "2026-07", days: 31 },
  { month: "2026-08", days: 31 },
  { month: "2026-09", days: 30 },
] as const;

const DIAGNOSIS_CATALOG = [
  ["Acute watery diarrhoea review", "SYN-AWD"],
  ["Suspected malaria symptom review", "SYN-MAL"],
  ["Upper respiratory infection", "SYN-URI"],
  ["Hypertension review", "SYN-HTN"],
  ["Diabetes review", "SYN-DM"],
  ["Skin infection review", "SYN-SKN"],
  ["Urinary symptoms", "SYN-UTI"],
  ["Tension-type headache", "SYN-HED"],
  ["Gastroenteritis review", "SYN-GE"],
  ["Minor injury review", "SYN-INJ"],
] as const;

const MEDICINES = [
  ["Oral rehydration salts", "1 sachet in 1 litre of water"],
  ["Paracetamol", "500 mg"],
  ["Amoxicillin", "500 mg"],
  ["Metformin", "500 mg"],
  ["Hydrochlorothiazide", "12.5 mg"],
  ["Zinc sulphate", "20 mg"],
] as const;

const LABORATORIES = [
  ["Malaria rapid test", "Synthetic negative"],
  ["Random blood glucose", "5.4 mmol/L"],
  ["Haemoglobin", "13.1 g/dL"],
  ["Urine dipstick", "Synthetic no abnormality recorded"],
  ["Stool microscopy", "Synthetic no parasite seen"],
] as const;

export type MultiClinicPatient = {
  globalSlot: number;
  facilityCode: MultiClinicFacilityCode;
  localSlot: number;
  mrn: string;
  firstName: string;
  surname: string;
  sex: "FEMALE" | "MALE" | "OTHER";
  dateOfBirth: string;
  registeredOn: string;
  phone: string;
  area: string;
  duplicateOtherIdentifier: boolean;
};

export type MultiClinicEncounter = {
  index: number;
  facilityCode: MultiClinicFacilityCode;
  patientGlobalSlot: number;
  at: string;
  encounterType: "OUTPATIENT" | "FOLLOW_UP";
  chiefComplaint: string | null;
};

export type MultiClinicDiagnosis = {
  encounterIndex: number;
  name: string;
  code: string | null;
  diagnosisType: "PROVISIONAL" | "CONFIRMED";
};

export type MultiClinicVital = {
  encounterIndex: number;
  systolicBp: number | null;
  diastolicBp: number | null;
  heartRate: number;
  temperatureC: string;
  weightKg: string;
  heightCm: string;
  bmi: string;
};

export type MultiClinicLab = {
  encounterIndex: number;
  testName: string;
  textualValue: string;
};

export type MultiClinicMedication = {
  encounterIndex: number;
  medicationName: string;
  dosage: string | null;
};

export type MultiClinicCase = {
  facilityCode: MultiClinicFacilityCode;
  disease: "CHOLERA" | "TYPHOID";
  caseClassification: "SUSPECTED" | "PROBABLE" | "DISCARDED";
  reportDate: string;
  onsetDate: string;
  patientGlobalSlot: number;
};

export type MultiClinicPlan = {
  patients: MultiClinicPatient[];
  encounters: MultiClinicEncounter[];
  diagnoses: MultiClinicDiagnosis[];
  vitals: MultiClinicVital[];
  laboratories: MultiClinicLab[];
  medications: MultiClinicMedication[];
  cases: MultiClinicCase[];
};

export function buildMultiClinicPlan(): MultiClinicPlan {
  const patients = buildPatients();
  const encounters = buildEncounters(patients);
  const diagnoses = buildDiagnoses(encounters);
  const vitals = buildVitals(encounters);
  const laboratories = buildLabs(encounters);
  const medications = buildMedications(encounters);
  const cases = buildCases(patients);
  const plan = { patients, encounters, diagnoses, vitals, laboratories, medications, cases };
  assertPlan(plan);
  return plan;
}

export function multiClinicPlanSummary(plan: MultiClinicPlan) {
  const byFacility = MULTI_CLINIC_FACILITY_PLANS.map((facility) => {
    const patients = plan.patients.filter((row) => row.facilityCode === facility.code);
    const encounters = plan.encounters.filter((row) => row.facilityCode === facility.code);
    const cases = plan.cases.filter((row) => row.facilityCode === facility.code);
    const cholera = cases.filter((row) => row.disease === "CHOLERA");
    const typhoid = cases.filter((row) => row.disease === "TYPHOID");
    return {
      code: facility.code,
      districtCode: facility.districtCode,
      patients: patients.length,
      encounters: encounters.length,
      cholera: cholera.length,
      choleraEligible: cholera.filter((row) => row.caseClassification !== "DISCARDED").length,
      typhoid: typhoid.length,
      typhoidEligible: typhoid.filter((row) => row.caseClassification !== "DISCARDED").length,
    };
  });
  return {
    marker: MULTI_CLINIC_MARKER,
    range: { from: MULTI_CLINIC_RANGE_START, to: MULTI_CLINIC_RANGE_END },
    patients: plan.patients.length,
    encounters: plan.encounters.length,
    diagnoses: plan.diagnoses.length,
    vitals: plan.vitals.length,
    laboratories: plan.laboratories.length,
    medications: plan.medications.length,
    cholera: plan.cases.filter((row) => row.disease === "CHOLERA").length,
    choleraEligible: plan.cases.filter((row) => row.disease === "CHOLERA" && row.caseClassification !== "DISCARDED").length,
    typhoid: plan.cases.filter((row) => row.disease === "TYPHOID").length,
    typhoidEligible: plan.cases.filter((row) => row.disease === "TYPHOID" && row.caseClassification !== "DISCARDED").length,
    visitsWithoutComplaint: plan.encounters.filter((row) => row.chiefComplaint == null).length,
    visitsWithoutVitals: plan.encounters.filter((row) => !plan.vitals.some((vital) => vital.encounterIndex === row.index)).length,
    visitsWithoutDiagnosis: plan.encounters.filter((row) => !plan.diagnoses.some((diagnosis) => diagnosis.encounterIndex === row.index)).length,
    byFacility,
    duplicateOtherIdentifier: MULTI_CLINIC_DUPLICATE_IDENTIFIER,
  };
}

function buildPatients(): MultiClinicPatient[] {
  const rows: MultiClinicPatient[] = [];
  let globalSlot = 0;
  for (const [facilityIndex, facility] of MULTI_CLINIC_FACILITY_PLANS.entries()) {
    const short = facility.code.replace("AFRI-DEMO-", "");
    for (let localSlot = 0; localSlot < facility.patients; localSlot += 1) {
      const month = MONTHS[localSlot % MONTHS.length];
      if (!month) throw new Error("Missing multi-clinic month definition.");
      const day = 1 + ((localSlot * 5) % month.days);
      // Offset keeps companion names off the SYN6M 0…179 slot range.
      const nameSlot = 1000 + facilityIndex * 100 + localSlot;
      const { firstName, surname } = fictionalPatientName(nameSlot);
      rows.push({
        globalSlot,
        facilityCode: facility.code,
        localSlot,
        mrn: `SYNMC-${short}-${String(localSlot + 1).padStart(4, "0")}`,
        firstName,
        surname,
        sex: localSlot % 5 === 0 ? "OTHER" : localSlot % 2 === 0 ? "FEMALE" : "MALE",
        dateOfBirth: iso(1958 + (localSlot % 45), (localSlot % 12) + 1, (localSlot % 27) + 1),
        registeredOn: iso(Number(month.month.slice(0, 4)), Number(month.month.slice(5, 7)), day),
        phone: `+263771${String(facilityIndex).padStart(1, "0")}${String(localSlot).padStart(4, "0")}`,
        area: `Synthetic ${facility.districtCode} Area ${(localSlot % 3) + 1}`,
        duplicateOtherIdentifier: facility.code === "AFRI-DEMO-02" && (localSlot === 0 || localSlot === 1),
      });
      globalSlot += 1;
    }
  }
  return rows;
}

function buildEncounters(patients: MultiClinicPatient[]): MultiClinicEncounter[] {
  const rows: MultiClinicEncounter[] = [];
  let index = 0;
  for (const facility of MULTI_CLINIC_FACILITY_PLANS) {
    const facilityPatients = patients.filter((patient) => patient.facilityCode === facility.code);
    const used = new Map<number, number>();
    for (let n = 0; n < facility.encounters; n += 1) {
      const patient = facilityPatients[n % facilityPatients.length];
      if (!patient) throw new Error(`No multi-clinic patient for ${facility.code}.`);
      const month = MONTHS[n % MONTHS.length];
      if (!month) throw new Error("Missing multi-clinic month definition.");
      const day = Math.max(
        Number(patient.registeredOn.slice(8, 10)),
        1 + ((n * 3) % month.days),
      );
      const at = `${iso(2026, Number(month.month.slice(5, 7)), Math.min(day, month.days))}T09:00:00.000Z`;
      const visitNumber = (used.get(patient.globalSlot) ?? 0) + 1;
      used.set(patient.globalSlot, visitNumber);
      rows.push({
        index,
        facilityCode: facility.code,
        patientGlobalSlot: patient.globalSlot,
        at,
        encounterType: visitNumber === 1 ? "OUTPATIENT" : "FOLLOW_UP",
        chiefComplaint:
          index % 11 === 0
            ? null
            : ["Watery stools", "Fever and headache", "Cough for three days", "Blood pressure check", "Raised blood sugar review"][
                index % 5
              ] ?? "Review",
      });
      index += 1;
    }
  }
  return rows;
}

function buildDiagnoses(encounters: MultiClinicEncounter[]): MultiClinicDiagnosis[] {
  return encounters
    .filter((encounter) => encounter.index % 12 !== 0)
    .map((encounter) => {
      const catalog = DIAGNOSIS_CATALOG[encounter.index % DIAGNOSIS_CATALOG.length];
      if (!catalog) throw new Error("Missing multi-clinic diagnosis catalog row.");
      return {
        encounterIndex: encounter.index,
        name: catalog[0],
        code: encounter.index % 8 === 0 ? null : catalog[1],
        diagnosisType: encounter.index % 5 === 0 ? "CONFIRMED" : "PROVISIONAL",
      };
    });
}

function buildVitals(encounters: MultiClinicEncounter[]): MultiClinicVital[] {
  return encounters
    .filter((encounter) => encounter.index % 9 !== 0)
    .map((encounter) => {
      const height = 150 + (encounter.index % 35);
      const weight = 48 + (encounter.index % 42);
      const missingBp = encounter.index % 15 === 0;
      return {
        encounterIndex: encounter.index,
        systolicBp: missingBp ? null : 110 + (encounter.index % 30),
        diastolicBp: missingBp ? null : 70 + (encounter.index % 18),
        heartRate: 64 + (encounter.index % 28),
        temperatureC: (36.3 + (encounter.index % 7) / 10).toFixed(1),
        weightKg: weight.toFixed(2),
        heightCm: height.toFixed(2),
        bmi: (weight / ((height / 100) * (height / 100))).toFixed(2),
      };
    });
}

function buildLabs(encounters: MultiClinicEncounter[]): MultiClinicLab[] {
  return encounters
    .filter((encounter) => encounter.index % 3 === 0)
    .map((encounter) => {
      const lab = LABORATORIES[encounter.index % LABORATORIES.length];
      if (!lab) throw new Error("Missing multi-clinic laboratory catalog row.");
      return { encounterIndex: encounter.index, testName: lab[0], textualValue: lab[1] };
    });
}

function buildMedications(encounters: MultiClinicEncounter[]): MultiClinicMedication[] {
  return encounters
    .filter((encounter) => encounter.index % 5 !== 4)
    .map((encounter) => {
      const medicine = MEDICINES[encounter.index % MEDICINES.length];
      if (!medicine) throw new Error("Missing multi-clinic medicine catalog row.");
      return {
        encounterIndex: encounter.index,
        medicationName: medicine[0],
        dosage: encounter.index % 10 === 0 ? null : medicine[1],
      };
    });
}

function buildCases(patients: MultiClinicPatient[]): MultiClinicCase[] {
  const rows: MultiClinicCase[] = [];
  for (const facility of MULTI_CLINIC_FACILITY_PLANS) {
    const facilityPatients = patients.filter((patient) => patient.facilityCode === facility.code);
    rows.push(
      ...diseaseCases(facility.code, "CHOLERA", facility.cholera, facility.choleraDiscarded, facilityPatients),
      ...diseaseCases(facility.code, "TYPHOID", facility.typhoid, facility.typhoidDiscarded, facilityPatients),
    );
  }
  return rows;
}

function diseaseCases(
  facilityCode: MultiClinicFacilityCode,
  disease: "CHOLERA" | "TYPHOID",
  total: number,
  discarded: number,
  patients: MultiClinicPatient[],
): MultiClinicCase[] {
  const rows: MultiClinicCase[] = [];
  for (let index = 0; index < total; index += 1) {
    const month = MONTHS[index % MONTHS.length];
    if (!month) throw new Error("Missing multi-clinic month definition.");
    const day = 2 + ((index * 7) % Math.max(1, month.days - 2));
    const reportDate = iso(2026, Number(month.month.slice(5, 7)), day);
    const isDiscarded = index >= total - discarded;
    const patient = patients[index % patients.length];
    if (!patient) throw new Error(`No patient available for ${facilityCode} ${disease} case.`);
    rows.push({
      facilityCode,
      disease,
      caseClassification: isDiscarded ? "DISCARDED" : index % 4 === 0 ? "PROBABLE" : "SUSPECTED",
      reportDate,
      onsetDate: shiftDay(reportDate, -1),
      patientGlobalSlot: patient.globalSlot,
    });
  }
  return rows;
}

function shiftDay(isoDate: string, days: number) {
  const date = new Date(`${isoDate}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function iso(year: number, month: number, day: number) {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function assertPlan(plan: MultiClinicPlan) {
  const expectedPatients = MULTI_CLINIC_FACILITY_PLANS.reduce((sum, facility) => sum + facility.patients, 0);
  const expectedEncounters = MULTI_CLINIC_FACILITY_PLANS.reduce((sum, facility) => sum + facility.encounters, 0);
  if (plan.patients.length !== expectedPatients) {
    throw new Error(`Expected ${expectedPatients} multi-clinic patients, planned ${plan.patients.length}.`);
  }
  if (plan.encounters.length !== expectedEncounters) {
    throw new Error(`Expected ${expectedEncounters} multi-clinic encounters, planned ${plan.encounters.length}.`);
  }
  if (plan.patients.some((patient) => patient.mrn.startsWith("SYN6M-"))) {
    throw new Error("Multi-clinic plan must not use SYN6M medical record numbers.");
  }
  if (plan.patients.some((patient) => patient.facilityCode === ("AFRI-DEMO-01" as MultiClinicFacilityCode))) {
    throw new Error("Multi-clinic plan must not target AFRI-DEMO-01.");
  }
  const mrns = new Set(plan.patients.map((patient) => patient.mrn));
  if (mrns.size !== plan.patients.length) throw new Error("Multi-clinic MRNs must be unique.");
  const phones = new Set(plan.patients.map((patient) => patient.phone));
  if (phones.size !== plan.patients.length) throw new Error("Multi-clinic phones must be unique.");
  const fullNames = new Set(plan.patients.map((patient) => `${patient.firstName} ${patient.surname}`));
  if (fullNames.size !== plan.patients.length) {
    throw new Error("Multi-clinic patient full names must be unique across the plan.");
  }
  for (const facility of MULTI_CLINIC_FACILITY_PLANS) {
    const patients = plan.patients.filter((row) => row.facilityCode === facility.code);
    const encounters = plan.encounters.filter((row) => row.facilityCode === facility.code);
    const cases = plan.cases.filter((row) => row.facilityCode === facility.code);
    const cholera = cases.filter((row) => row.disease === "CHOLERA");
    const typhoid = cases.filter((row) => row.disease === "TYPHOID");
    if (patients.length !== facility.patients || encounters.length !== facility.encounters) {
      throw new Error(`Facility ${facility.code} volume mismatch.`);
    }
    if (cholera.length !== facility.cholera || typhoid.length !== facility.typhoid) {
      throw new Error(`Facility ${facility.code} case volume mismatch.`);
    }
    if (cholera.filter((row) => row.caseClassification === "DISCARDED").length !== facility.choleraDiscarded) {
      throw new Error(`Facility ${facility.code} cholera discarded mismatch.`);
    }
    if (typhoid.filter((row) => row.caseClassification === "DISCARDED").length !== facility.typhoidDiscarded) {
      throw new Error(`Facility ${facility.code} typhoid discarded mismatch.`);
    }
    for (const month of MONTHS) {
      if (!encounters.some((row) => row.at.startsWith(month.month))) {
        throw new Error(`${facility.code} is missing visits in ${month.month}.`);
      }
    }
  }
  const eastPatients = plan.patients.filter((row) => row.facilityCode === "AFRI-DEMO-05" || row.facilityCode === "AFRI-DEMO-06");
  const centralPatients = plan.patients.filter((row) =>
    row.facilityCode === "AFRI-DEMO-02" || row.facilityCode === "AFRI-DEMO-03" || row.facilityCode === "AFRI-DEMO-04",
  );
  if (eastPatients.length < 1 || centralPatients.length < 1) {
    throw new Error("Plan must include both Harare Central and Harare East Demonstration clinics.");
  }
}
