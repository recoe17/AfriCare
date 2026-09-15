import type { RiskClassification } from "@prisma/client";

/**
 * Map binary model output to Prisma RiskClassification.
 * Research models are binary (0/1); ordinal LOW/MODERATE/HIGH bands are not trained.
 */
export function mapBinaryToRiskClassification(
  riskClass: 0 | 1,
): Extract<RiskClassification, "LOW" | "HIGH"> {
  return riskClass === 1 ? "HIGH" : "LOW";
}
