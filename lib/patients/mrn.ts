import { randomBytes } from "crypto";

/**
 * Facility MRN strategy (Phase 3A)
 *
 * Format: `{FACILITY_CODE}-{YYMMDD}-{RANDOM6}`
 * Example: `AFRI-DEMO-01-260914-A3F91C`
 *
 * - Not derived from national ID, phone, DOB, or surname
 * - Unique per facility via DB partial unique index on FACILITY_MRN
 * - Concurrency-safe: random component + retry on unique conflict (no count+1)
 */
export function buildFacilityMrnCandidate(facilityCode: string, now = new Date()): string {
  const safeCode = facilityCode
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, "")
    .slice(0, 24);
  const yy = String(now.getUTCFullYear()).slice(-2);
  const mm = String(now.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(now.getUTCDate()).padStart(2, "0");
  const random = randomBytes(3).toString("hex").toUpperCase();
  return `${safeCode}-${yy}${mm}${dd}-${random}`;
}
