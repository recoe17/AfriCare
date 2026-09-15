/**
 * Prediction-time age helpers (Phase 4B/4H).
 * Age is derived at assessment time — never stored as a permanent patient attribute.
 */

export function ageYearsAt(dateOfBirth: Date, predictionDate: Date): number {
  if (dateOfBirth.getTime() > predictionDate.getTime()) {
    throw new Error("date_of_birth cannot be after prediction_date");
  }
  let years = predictionDate.getUTCFullYear() - dateOfBirth.getUTCFullYear();
  const monthDiff = predictionDate.getUTCMonth() - dateOfBirth.getUTCMonth();
  const dayDiff = predictionDate.getUTCDate() - dateOfBirth.getUTCDate();
  if (monthDiff < 0 || (monthDiff === 0 && dayDiff < 0)) {
    years -= 1;
  }
  if (years < 0 || years > 120) {
    throw new Error(`unrealistic age: ${years}`);
  }
  return years;
}

/**
 * CDC BRFSS Diabetes Health Indicators Age ordinal (1–13).
 * Research models were trained on this encoding, not calendar years.
 */
export function brfssAgeBucket(years: number): number {
  if (years < 18) return 1;
  if (years <= 24) return 1;
  if (years <= 29) return 2;
  if (years <= 34) return 3;
  if (years <= 39) return 4;
  if (years <= 44) return 5;
  if (years <= 49) return 6;
  if (years <= 54) return 7;
  if (years <= 59) return 8;
  if (years <= 64) return 9;
  if (years <= 69) return 10;
  if (years <= 74) return 11;
  if (years <= 79) return 12;
  return 13;
}
