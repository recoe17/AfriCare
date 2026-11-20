/**
 * Score patterns applied to existing dummy clinic records for the Prediction lab overview.
 */

export const DEMO_PREDICTION_THRESHOLD = 0.5;
export const NCD_OVERVIEW_TARGET = 60;
export const NCD_OVERVIEW_SNAPSHOT_FLAG = "ncdOverviewAssignment";
export const NCD_OVERVIEW_NOTE =
  "DEMONSTRATION ONLY. Inserted NCD overview labels on an existing dummy clinic record. Not calculated from this chart. The model service was not called.";

export type DemoDiseaseId = "DIABETES" | "HYPERTENSION" | "CARDIOVASCULAR_DISEASE";

export type DemoScore = {
  modelId: string;
  probability: number;
  predictedClass: 0 | 1;
};

export type DemoOverviewPerson = {
  code: string;
  displayName: string;
  firstName: string;
  surname: string;
  sex: "FEMALE" | "MALE";
  scores: Record<DemoDiseaseId, DemoScore>;
};

export type RegisterPatient = {
  code: string;
  firstName: string;
  surname: string;
  sex: "FEMALE" | "MALE";
};

export const DEMO_DISEASE_ORDER: DemoDiseaseId[] = [
  "DIABETES",
  "HYPERTENSION",
  "CARDIOVASCULAR_DISEASE",
];

export const DEMO_DISEASE_LABEL: Record<DemoDiseaseId, string> = {
  DIABETES: "Diabetes",
  HYPERTENSION: "Hypertension",
  CARDIOVASCULAR_DISEASE: "Cardiovascular disease",
};

export const DEMO_PREDICTION_OVERVIEW_NOTICE =
  "Existing dummy clinic records already on the register, with inserted class labels at 0.50 so the board can be shown. Not live scores from visit fields and not real patients. A person can fill one condition, two, or all three.";

function score(modelId: string, probability: number): DemoScore {
  return {
    modelId,
    probability,
    predictedClass: probability >= DEMO_PREDICTION_THRESHOLD ? 1 : 0,
  };
}

type CohortSpec = {
  count: number;
  diabetes: number;
  hypertension: number;
  cvd: number;
};

/** 60 rows: 24 one condition, 21 two, 8 all three, 7 none. */
const COHORT_SPEC: CohortSpec[] = [
  { count: 8, diabetes: 0.74, hypertension: 0.22, cvd: 0.18 },
  { count: 8, diabetes: 0.19, hypertension: 0.71, cvd: 0.24 },
  { count: 8, diabetes: 0.21, hypertension: 0.28, cvd: 0.76 },
  { count: 7, diabetes: 0.68, hypertension: 0.63, cvd: 0.27 },
  { count: 7, diabetes: 0.77, hypertension: 0.31, cvd: 0.66 },
  { count: 7, diabetes: 0.29, hypertension: 0.69, cvd: 0.58 },
  { count: 8, diabetes: 0.81, hypertension: 0.64, cvd: 0.72 },
  { count: 7, diabetes: 0.23, hypertension: 0.34, cvd: 0.16 },
];

function clampProbability(value: number) {
  const bounded = Math.min(0.99, Math.max(0.01, value));
  if (bounded >= DEMO_PREDICTION_THRESHOLD && value < DEMO_PREDICTION_THRESHOLD) return 0.49;
  if (bounded < DEMO_PREDICTION_THRESHOLD && value >= DEMO_PREDICTION_THRESHOLD) return 0.5;
  return Number(bounded.toFixed(2));
}

export function ncdOverviewScorePatterns() {
  const patterns: Array<Record<DemoDiseaseId, DemoScore>> = [];
  for (const row of COHORT_SPEC) {
    for (let offset = 0; offset < row.count; offset += 1) {
      const jitter = offset * 0.01;
      patterns.push({
        DIABETES: score("LR-DIABETES-001", clampProbability(row.diabetes + jitter)),
        HYPERTENSION: score("LR-HYPERTENSION-001", clampProbability(row.hypertension + jitter)),
        CARDIOVASCULAR_DISEASE: score("LR-CVD-001", clampProbability(row.cvd + jitter)),
      });
    }
  }
  return patterns;
}

export function attachPatternsToRegister(patients: RegisterPatient[]): DemoOverviewPerson[] {
  const patterns = ncdOverviewScorePatterns();
  return patients.slice(0, NCD_OVERVIEW_TARGET).map((patient, index) => {
    const scores = patterns[index] ?? patterns[0]!;
    return {
      code: patient.code,
      firstName: patient.firstName,
      surname: patient.surname,
      displayName: `${patient.firstName} ${patient.surname}`,
      sex: patient.sex,
      scores,
    };
  });
}

export function positiveDiseases(person: DemoOverviewPerson) {
  return DEMO_DISEASE_ORDER.filter((disease) => person.scores[disease].predictedClass === 1);
}

export function groupDemoPredictionOverview(people: DemoOverviewPerson[]) {
  const likely: Record<DemoDiseaseId, DemoOverviewPerson[]> = {
    DIABETES: [],
    HYPERTENSION: [],
    CARDIOVASCULAR_DISEASE: [],
  };
  const moreThanOne: DemoOverviewPerson[] = [];
  let oneCondition = 0;
  let twoConditions = 0;
  let threeConditions = 0;
  for (const person of people) {
    const positive = positiveDiseases(person);
    for (const disease of positive) likely[disease].push(person);
    if (positive.length === 1) oneCondition += 1;
    if (positive.length === 2) {
      twoConditions += 1;
      moreThanOne.push(person);
    }
    if (positive.length === 3) {
      threeConditions += 1;
      moreThanOne.push(person);
    }
  }
  return {
    threshold: DEMO_PREDICTION_THRESHOLD,
    likely,
    moreThanOne,
    cohortSize: people.length,
    nonePositive: people.filter((person) => positiveDiseases(person).length === 0).length,
    oneCondition,
    twoConditions,
    threeConditions,
  };
}
