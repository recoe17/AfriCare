/**
 * Provisional cholera and typhoid rules.
 *
 * These numbers are demonstration settings for AfriCare.
 * They are not official Zimbabwe outbreak thresholds.
 * Public-health authority approval is required before operational use.
 */

export const SURVEILLANCE_APPROVAL =
  "PROVISIONAL_NOT_APPROVED_FOR_OPERATIONAL_USE" as const;

export const SIGNAL_LABEL =
  "Potential surveillance signal requiring public-health review. This is not a confirmed outbreak.";

export type SurveillanceDiseaseId = "CHOLERA" | "TYPHOID";
export type SurveillanceGeoLevel = "DISTRICT" | "PROVINCE";

export type ProvisionalRule = {
  id: string;
  disease: SurveillanceDiseaseId;
  geoLevel: SurveillanceGeoLevel;
  windowDays: number;
  threshold: number;
  alertLevel: "MODERATE" | "HIGH";
  provisional: true;
};

export const PROVISIONAL_RULES: ProvisionalRule[] = [
  {
    id: "CHOLERA-DISTRICT-7D",
    disease: "CHOLERA",
    geoLevel: "DISTRICT",
    windowDays: 7,
    threshold: 5,
    alertLevel: "MODERATE",
    provisional: true,
  },
  {
    id: "CHOLERA-PROVINCE-7D",
    disease: "CHOLERA",
    geoLevel: "PROVINCE",
    windowDays: 7,
    threshold: 15,
    alertLevel: "HIGH",
    provisional: true,
  },
  {
    id: "TYPHOID-DISTRICT-14D",
    disease: "TYPHOID",
    geoLevel: "DISTRICT",
    windowDays: 14,
    threshold: 5,
    alertLevel: "MODERATE",
    provisional: true,
  },
  {
    id: "TYPHOID-PROVINCE-14D",
    disease: "TYPHOID",
    geoLevel: "PROVINCE",
    windowDays: 14,
    threshold: 15,
    alertLevel: "HIGH",
    provisional: true,
  },
];

export function rulesFor(disease?: SurveillanceDiseaseId) {
  return disease ? PROVISIONAL_RULES.filter((rule) => rule.disease === disease) : PROVISIONAL_RULES;
}

/** Inclusive window ending on asOf. A 7-day window is asOf and the previous 6 dates. */
export function observationWindow(asOf: Date, windowDays: number) {
  if (!Number.isInteger(windowDays) || windowDays < 1 || windowDays > 90) {
    throw new Error("Observation window must be 1–90 days.");
  }
  const end = utcDate(asOf);
  const start = new Date(end);
  start.setUTCDate(start.getUTCDate() - (windowDays - 1));
  return { start, end };
}

export function utcDate(value: Date) {
  return new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate()));
}

export function isEligibleSurveillanceCase(input: {
  caseClassification: string;
  deletedAt?: Date | null;
}) {
  return input.deletedAt == null && input.caseClassification !== "DISCARDED";
}

/** Alert when the eligible count reaches the configured threshold. */
export function thresholdReached(observedCount: number, threshold: number) {
  return observedCount >= threshold;
}

export function signalKey(input: {
  ruleId: string;
  disease: string;
  geoLevel: string;
  areaId: string;
  windowStart: string;
  windowEnd: string;
  threshold: number;
}) {
  return [
    input.ruleId,
    input.disease,
    input.geoLevel,
    input.areaId,
    input.windowStart,
    input.windowEnd,
    String(input.threshold),
  ].join("|");
}

export function isoDate(value: Date) {
  return value.toISOString().slice(0, 10);
}
