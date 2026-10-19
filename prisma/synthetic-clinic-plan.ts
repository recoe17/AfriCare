/**
 * TEST DATA ONLY.
 * Deterministic six-month plan for AfriCare Demo Clinic chart testing.
 * These rows are not official Zimbabwean health data and not real patients.
 * No national ID numbers are produced.
 */

export const SYNTHETIC_MARKER = "SYN6M";
export const SYNTHETIC_NOTICE =
  "TEST DATA ONLY SYN6M. Synthetic AfriCare development record. Not a real person, not a real patient, and not official Zimbabwean health data.";
export const RANGE_START = "2026-04-01";
export const RANGE_END = "2026-09-30";
export const PLAN_SEED = 20260401;

const MONTHS = [
  { month: "2026-04", days: 30, patients: 22, encounters: 40 },
  { month: "2026-05", days: 31, patients: 28, encounters: 48 },
  { month: "2026-06", days: 30, patients: 34, encounters: 56 },
  { month: "2026-07", days: 31, patients: 42, encounters: 72 },
  { month: "2026-08", days: 31, patients: 30, encounters: 56 },
  { month: "2026-09", days: 30, patients: 24, encounters: 48 },
] as const;

/**
 * Fictional given names and surnames used only for SYN6M demonstration rows.
 * Lists mix naming traditions found in Zimbabwe. Names are not linked to sex,
 * diagnosis, disease, or clinical outcome. These do not identify real people.
 */
const FIRST_NAMES = [
  "Tendai", "Rudo", "Tafadzwa", "Chipo", "Farai", "Nyasha", "Tinashe", "Rutendo",
  "Kuda", "Simba", "Anesu", "Tariro", "Panashe", "Tanaka", "Munashe", "Ruvimbo",
  "Tadiwa", "Shamiso", "Tatenda", "Blessing", "Tsitsi", "Kudakwashe", "Takudzwa", "Vimbai",
  "Chenai", "Danai", "Fungai", "Paidamoyo", "Nyarai", "Chiedza", "Ruvarashe", "Tanyaradzwa",
  "Isheanesu", "Mufaro", "Nokutenda", "Tinotenda", "Wadzanai", "Sipho", "Thabo", "Nokuthula",
  "Busisiwe", "Themba", "Nothando", "Siphiwe", "Mandla", "Thandiwe", "Lindiwe", "Sibusiso",
  "Nomsa", "Bongani", "Zodwa", "Mbali", "Gift", "Hope", "Memory", "Patience",
  "Lovemore", "Precious", "Tawananyasha", "Nkosana",
] as const;

const SURNAMES = [
  "Moyo", "Ndlovu", "Muchengeti", "Chikowore", "Mupfumi", "Sibanda", "Mlambo", "Zhou",
  "Mutsvangwa", "Nyathi", "Chari", "Ncube", "Mpofu", "Phiri", "Banda", "Tembo",
  "Khumalo", "Nkomo", "Tshuma", "Gumbo", "Marufu", "Mapfumo", "Mukono", "Sithole",
  "Mahlangu", "Chirwa", "Hove", "Makoni", "Shumba", "Zimunya", "Madziva", "Matongo",
  "Chiremba", "Nyoni", "Masuku", "Dlamini", "Mlotshwa", "Chirume", "Gweshe", "Kadenge",
  "Munyoro", "Nhongo", "Rukuni", "Chivasa", "Musekwa", "Choto", "Machingura", "Mawere",
  "Nkiwane", "Jera", "Pasi", "Gwaze", "Muponda", "Chigumba", "Mukanya", "Taruvinga",
  "Chidzonga", "Murwira", "Nyandoro", "Dube",
] as const;

/** Coprime to FIRST_NAMES.length * SURNAMES.length so consecutive slots spread across surnames. */
const NAME_PAIR_STRIDE = 47;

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

export type SyntheticPatient = {
  slot: number;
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

export type SyntheticEncounter = {
  index: number;
  patientSlot: number;
  at: string;
  encounterType: "OUTPATIENT" | "FOLLOW_UP";
  chiefComplaint: string | null;
};

export type SyntheticDiagnosis = {
  encounterIndex: number;
  name: string;
  code: string | null;
  diagnosisType: "PROVISIONAL" | "CONFIRMED";
};

export type SyntheticVital = {
  encounterIndex: number;
  systolicBp: number | null;
  diastolicBp: number | null;
  heartRate: number;
  temperatureC: string;
  weightKg: string;
  heightCm: string;
  bmi: string;
};

export type SyntheticLab = {
  encounterIndex: number;
  testName: string;
  textualValue: string;
};

export type SyntheticMedication = {
  encounterIndex: number;
  medicationName: string;
  dosage: string | null;
};

export type SyntheticCase = {
  disease: "CHOLERA" | "TYPHOID";
  caseClassification: "SUSPECTED" | "PROBABLE" | "DISCARDED";
  reportDate: string;
  onsetDate: string;
  patientSlot: number;
};

export type SyntheticPlan = {
  patients: SyntheticPatient[];
  encounters: SyntheticEncounter[];
  diagnoses: SyntheticDiagnosis[];
  vitals: SyntheticVital[];
  laboratories: SyntheticLab[];
  medications: SyntheticMedication[];
  cases: SyntheticCase[];
};

export function buildSyntheticPlan(): SyntheticPlan {
  const patients = buildPatients();
  const encounters = buildEncounters(patients);
  const diagnoses = buildDiagnoses(encounters);
  const vitals = buildVitals(encounters);
  const laboratories = buildLabs(encounters);
  const medications = buildMedications(encounters);
  const cases = buildCases();
  const plan = { patients, encounters, diagnoses, vitals, laboratories, medications, cases };
  assertPlan(plan);
  return plan;
}

/**
 * Deterministic fictional name for a SYN6M patient slot.
 * Pairing walks a stride through the first-name × surname product so full names
 * stay unique across the 180-patient plan and consecutive slots do not share a surname.
 */
export function fictionalPatientName(slot: number): { firstName: string; surname: string } {
  if (!Number.isInteger(slot) || slot < 0) {
    throw new Error(`Synthetic patient slot must be a non-negative integer, received ${slot}.`);
  }
  const pairSpace = FIRST_NAMES.length * SURNAMES.length;
  const mixed = (slot * NAME_PAIR_STRIDE) % pairSpace;
  // Surname advances on every mixed step so consecutive slots do not share a family name.
  const surname = SURNAMES[mixed % SURNAMES.length];
  const firstName = FIRST_NAMES[Math.floor(mixed / SURNAMES.length) % FIRST_NAMES.length];
  if (!firstName || !surname) {
    throw new Error(`Unable to assign a fictional name for synthetic patient slot ${slot}.`);
  }
  return { firstName, surname };
}

function buildPatients(): SyntheticPatient[] {
  const rows: SyntheticPatient[] = [];
  let slot = 0;
  for (const month of MONTHS) {
    for (let n = 0; n < month.patients; n += 1) {
      const day = 1 + ((n * 3) % month.days);
      const { firstName, surname } = fictionalPatientName(slot);
      rows.push({
        slot,
        mrn: `SYN6M-${String(slot + 1).padStart(4, "0")}`,
        firstName,
        surname,
        sex: slot % 5 === 0 ? "OTHER" : slot % 2 === 0 ? "FEMALE" : "MALE",
        dateOfBirth: iso(1955 + (slot % 50), (slot % 12) + 1, (slot % 27) + 1),
        registeredOn: iso(Number(month.month.slice(0, 4)), Number(month.month.slice(5, 7)), day),
        phone: `+26377000${String(slot).padStart(4, "0")}`,
        area: `Synthetic Harare Area ${(slot % 3) + 1}`,
        duplicateOtherIdentifier: slot === 0 || slot === 1,
      });
      slot += 1;
    }
  }
  return rows;
}

function buildEncounters(patients: SyntheticPatient[]): SyntheticEncounter[] {
  const rows: SyntheticEncounter[] = [];
  const used = new Map<number, number>();
  let index = 0;
  for (const month of MONTHS) {
    const eligible = patients.filter((patient) => patient.registeredOn.slice(0, 7) <= month.month);
    for (let n = 0; n < month.encounters; n += 1) {
      const patient = eligible[(n * 5 + index) % eligible.length];
      if (!patient) throw new Error(`No synthetic patient available for ${month.month}.`);
      const day = Math.max(
        Number(patient.registeredOn.slice(8, 10)),
        1 + ((n * 4) % month.days),
      );
      const at = `${iso(2026, Number(month.month.slice(5, 7)), Math.min(day, month.days))}T08:00:00.000Z`;
      const visitNumber = (used.get(patient.slot) ?? 0) + 1;
      used.set(patient.slot, visitNumber);
      const complaint =
        index % 13 === 0
          ? null
          : ["Watery stools", "Fever and headache", "Cough for three days", "Blood pressure check", "Raised blood sugar review"][index % 5] ?? "Review";
      rows.push({
        index,
        patientSlot: patient.slot,
        at,
        encounterType: visitNumber === 1 ? "OUTPATIENT" : "FOLLOW_UP",
        chiefComplaint: complaint,
      });
      index += 1;
    }
  }
  return rows;
}

function buildDiagnoses(encounters: SyntheticEncounter[]): SyntheticDiagnosis[] {
  const rows: SyntheticDiagnosis[] = [];
  for (const encounter of encounters) {
    if (encounter.index % 14 === 0) continue;
    const catalog = DIAGNOSIS_CATALOG[encounter.index % DIAGNOSIS_CATALOG.length];
    if (!catalog) continue;
    rows.push({
      encounterIndex: encounter.index,
      name: catalog[0],
      code: encounter.index % 9 === 0 ? null : catalog[1],
      diagnosisType: encounter.index % 6 === 0 ? "CONFIRMED" : "PROVISIONAL",
    });
  }
  const extras = encounters.filter((encounter) => encounter.index % 14 !== 0).slice(0, 300 - rows.length);
  for (const encounter of extras) {
    const catalog = DIAGNOSIS_CATALOG[(encounter.index + 3) % DIAGNOSIS_CATALOG.length];
    if (!catalog) continue;
    rows.push({
      encounterIndex: encounter.index,
      name: catalog[0],
      code: catalog[1],
      diagnosisType: "PROVISIONAL",
    });
  }
  return rows;
}

function buildVitals(encounters: SyntheticEncounter[]): SyntheticVital[] {
  const candidates = encounters.filter((encounter) => encounter.index % 10 !== 0).slice(0, 280);
  return candidates.map((encounter) => {
    const height = 150 + (encounter.index % 35);
    const weight = 48 + (encounter.index % 42);
    const missingBp = encounter.index % 17 === 0;
    return {
      encounterIndex: encounter.index,
      systolicBp: missingBp ? null : 108 + (encounter.index % 35),
      diastolicBp: missingBp ? null : 68 + (encounter.index % 20),
      heartRate: 62 + (encounter.index % 30),
      temperatureC: (36.2 + (encounter.index % 8) / 10).toFixed(1),
      weightKg: weight.toFixed(2),
      heightCm: height.toFixed(2),
      bmi: (weight / ((height / 100) * (height / 100))).toFixed(2),
    };
  });
}

function buildLabs(encounters: SyntheticEncounter[]): SyntheticLab[] {
  return encounters
    .filter((encounter) => encounter.index % 2 === 0)
    .slice(0, 150)
    .map((encounter) => {
      const lab = LABORATORIES[encounter.index % LABORATORIES.length];
      if (!lab) throw new Error("Missing synthetic laboratory catalog row.");
      return { encounterIndex: encounter.index, testName: lab[0], textualValue: lab[1] };
    });
}

function buildMedications(encounters: SyntheticEncounter[]): SyntheticMedication[] {
  return encounters
    .filter((encounter) => encounter.index % 4 !== 3)
    .map((encounter) => {
      const medicine = MEDICINES[encounter.index % MEDICINES.length];
      if (!medicine) throw new Error("Missing synthetic medicine catalog row.");
      return {
        encounterIndex: encounter.index,
        medicationName: medicine[0],
        dosage: encounter.index % 11 === 0 ? null : medicine[1],
      };
    });
}

function buildCases(): SyntheticCase[] {
  const cholera: Array<[string, "SUSPECTED" | "DISCARDED"]> = [
    ...listed("2026-04", [3, 10, 18], "SUSPECTED"),
    ["2026-04-27", "DISCARDED"],
    ...listed("2026-05", [4, 5, 6, 7, 8, 9], "SUSPECTED"),
    ...listed("2026-06", [2, 12, 20], "SUSPECTED"),
    ["2026-06-28", "DISCARDED"],
    ...listed("2026-07", [6, 6, 6, 7, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12], "SUSPECTED"),
    ...listed("2026-08", [4, 15, 26], "SUSPECTED"),
    ...listed("2026-09", [2, 14], "SUSPECTED"),
    ["2026-09-25", "DISCARDED"],
  ];
  const typhoid: Array<[string, "SUSPECTED" | "DISCARDED"]> = [
    ...listed("2026-04", [2, 8, 14, 21], "SUSPECTED"),
    ["2026-04-28", "DISCARDED"],
    ...listed("2026-05", [3, 4, 5, 6, 7, 8, 18, 25], "SUSPECTED"),
    ...listed("2026-06", [3, 9, 16, 22], "SUSPECTED"),
    ["2026-06-29", "DISCARDED"],
    ...listed("2026-07", [5, 12, 19, 26], "SUSPECTED"),
    ...listed("2026-08", [3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10], "SUSPECTED"),
    ...listed("2026-09", [4, 11, 18], "SUSPECTED"),
    ["2026-09-27", "DISCARDED"],
  ];
  return [
    ...toCases("CHOLERA", cholera),
    ...toCases("TYPHOID", typhoid),
  ];
}

function listed(month: string, days: number[], classification: "SUSPECTED"): Array<[string, "SUSPECTED"]> {
  return days.map((day) => [`${month}-${String(day).padStart(2, "0")}`, classification]);
}

function toCases(
  disease: "CHOLERA" | "TYPHOID",
  rows: Array<[string, "SUSPECTED" | "DISCARDED"]>,
): SyntheticCase[] {
  return rows.map(([reportDate, classification], index) => ({
    disease,
    caseClassification: classification === "DISCARDED" ? "DISCARDED" : index % 5 === 0 ? "PROBABLE" : "SUSPECTED",
    reportDate,
    onsetDate: shiftDay(reportDate, -1),
    patientSlot: index % 180,
  }));
}

function shiftDay(isoDate: string, days: number) {
  const date = new Date(`${isoDate}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function iso(year: number, month: number, day: number) {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function assertPlan(plan: SyntheticPlan) {
  if (plan.patients.length !== 180) throw new Error(`Expected 180 patients, planned ${plan.patients.length}.`);
  if (plan.encounters.length !== 320) throw new Error(`Expected 320 encounters, planned ${plan.encounters.length}.`);
  if (plan.diagnoses.length !== 300) throw new Error(`Expected 300 diagnoses, planned ${plan.diagnoses.length}.`);
  if (plan.vitals.length !== 280) throw new Error(`Expected 280 vital signs, planned ${plan.vitals.length}.`);
  if (plan.laboratories.length !== 150) throw new Error(`Expected 150 laboratory results, planned ${plan.laboratories.length}.`);
  if (plan.medications.length !== 240) throw new Error(`Expected 240 medications, planned ${plan.medications.length}.`);
  const cholera = plan.cases.filter((row) => row.disease === "CHOLERA");
  const typhoid = plan.cases.filter((row) => row.disease === "TYPHOID");
  if (cholera.length !== 36 || typhoid.length !== 42) {
    throw new Error(`Expected 36 cholera and 42 typhoid cases, planned ${cholera.length} and ${typhoid.length}.`);
  }
  const fullNames = new Set(plan.patients.map((row) => `${row.firstName} ${row.surname}`));
  if (fullNames.size !== plan.patients.length) {
    throw new Error("Synthetic patient full names must be unique across the plan.");
  }
  const surnameCounts = new Map<string, number>();
  for (const patient of plan.patients) {
    surnameCounts.set(patient.surname, (surnameCounts.get(patient.surname) ?? 0) + 1);
  }
  for (const [surname, count] of surnameCounts) {
    if (count > 6) {
      throw new Error(`Surname ${surname} appears ${count} times; expected a more even spread.`);
    }
  }
  for (const month of MONTHS) {
    const registrations = plan.patients.filter((row) => row.registeredOn.startsWith(month.month)).length;
    const visits = plan.encounters.filter((row) => row.at.startsWith(month.month)).length;
    const diagnoses = plan.diagnoses.filter((row) => plan.encounters[row.encounterIndex]?.at.startsWith(month.month)).length;
    const labs = plan.laboratories.filter((row) => plan.encounters[row.encounterIndex]?.at.startsWith(month.month)).length;
    const medicines = plan.medications.filter((row) => plan.encounters[row.encounterIndex]?.at.startsWith(month.month)).length;
    if ([registrations, visits, diagnoses, labs, medicines].some((count) => count < 1)) {
      throw new Error(`${month.month} is missing a clinical series.`);
    }
  }
}

export function planSummary(plan: SyntheticPlan) {
  return {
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
    vitalsMissingBp: plan.vitals.filter((row) => row.systolicBp == null || row.diastolicBp == null).length,
    diagnosesMissingCode: plan.diagnoses.filter((row) => row.code == null).length,
    medicationsMissingDosage: plan.medications.filter((row) => row.dosage == null).length,
    duplicateOtherIdentifier: "SYN6M-DUPLICATE-CHECK",
  };
}
