const LABELS: Record<string, string> = {
  CHOLERA: "Cholera",
  TYPHOID: "Typhoid",
  DIABETES: "Diabetes",
  HYPERTENSION: "Hypertension",
  CARDIOVASCULAR_DISEASE: "Heart disease",
  DISTRICT: "District",
  PROVINCE: "Province",
};

/** Presentation only. Stored enum values and API contracts stay unchanged. */
export function diseasePresentationLabel(value: string) {
  return LABELS[value] ?? value.replaceAll("_", " ").toLowerCase();
}
