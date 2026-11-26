import { ASSISTANT_OPERATIONS, type AssistantOperationId } from "@/lib/assistant/operations";

export type AssistantMatch =
  | { kind: "operation"; id: AssistantOperationId }
  | { kind: "ambiguous"; ids: AssistantOperationId[] }
  | { kind: "unsupported"; reason: "phi" | "sql" | "prediction" | "conclusion" | "unknown" };

const MONTHS: Record<string, number> = {
  january: 1,
  february: 2,
  march: 3,
  april: 4,
  may: 5,
  june: 6,
  july: 7,
  august: 8,
  september: 9,
  october: 10,
  november: 11,
  december: 12,
};

function normalize(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9\s-]/g, " ").replace(/\s+/g, " ").trim();
}

function has(text: string, ...needles: string[]) {
  return needles.some((needle) => text.includes(needle));
}

function gap(text: string) {
  return has(text, "missing", "without", "no ");
}

/**
 * Maps a sentence onto one allow-listed operation.
 * The match never builds a query. The server still checks the operation id.
 */
export function matchAssistantQuestion(question: string): AssistantMatch {
  const text = normalize(question);
  if (!text) return { kind: "unsupported", reason: "unknown" };
  if (has(text, "select ", "drop table", "delete from", " sql") || text === "sql" || text.startsWith("sql ")) {
    return { kind: "unsupported", reason: "sql" };
  }
  if (has(text, "patient name", " named ", "national id", " mrn", "who is", "list patients", "show me the patient")) {
    return { kind: "unsupported", reason: "phi" };
  }
  if (has(text, "predict", "risk score", "probability")) {
    return { kind: "unsupported", reason: "prediction" };
  }
  if (has(text, "outbreak", "are they safe", "is it safe", "healthy", "data is complete", "records are complete")) {
    return { kind: "unsupported", reason: "conclusion" };
  }

  const rules: Array<{ id: AssistantOperationId; test: (value: string) => boolean }> = [
    {
      id: "visits_without_vitals",
      test: (value) => has(value, "visit", "encounter") && has(value, "vital") && gap(value),
    },
    {
      id: "visits_without_diagnosis",
      test: (value) => has(value, "visit", "encounter") && has(value, "diagnos") && gap(value),
    },
    {
      id: "visits_missing_complaint",
      test: (value) => has(value, "visit", "encounter") && has(value, "complaint", "reason for") && gap(value),
    },
    {
      id: "vitals_missing_bp",
      test: (value) => has(value, "blood pressure", "systolic") && gap(value),
    },
    {
      id: "diagnoses_missing_code",
      test: (value) => has(value, "diagnos") && has(value, "code") && gap(value),
    },
    {
      id: "medications_missing_dosage",
      test: (value) => has(value, "medicine", "medication") && has(value, "dosage", "dose") && gap(value),
    },
    {
      id: "duplicate_identifiers",
      test: (value) => has(value, "duplicate", "repeated") && has(value, "identifier"),
    },
    {
      id: "visits_by_clinic",
      test: (value) => has(value, "visit", "encounter") && has(value, "by clinic", "each clinic", "per clinic", "compare"),
    },
    {
      id: "surveillance_alerts",
      test: (value) => has(value, "alert"),
    },
    {
      id: "surveillance_cases",
      test: (value) => has(value, "cholera", "typhoid", "surveillance case"),
    },
    {
      id: "patient_register_total",
      test: (value) =>
        has(value, "on the register", "all patients", "total patients") ||
        (has(value, "patient", "people") && has(value, "register") && !has(value, "registered")),
    },
    {
      id: "patient_registrations",
      test: (value) =>
        has(value, "patient", "people", "registration") &&
        !has(value, "on the register", "all patients", "vital", "diagnos", "medicine", "medication", "lab", "cholera", "typhoid", "alert", "duplicate"),
    },
    {
      id: "encounters",
      test: (value) =>
        has(value, "visit", "encounter", "attendance") &&
        !has(value, "vital", "diagnos", "complaint", "reason for", "by clinic", "each clinic", "per clinic", "compare", "missing", "without", "no "),
    },
    {
      id: "diagnoses",
      test: (value) => has(value, "diagnos") && !(has(value, "code") && gap(value)) && !has(value, "visit", "encounter"),
    },
    {
      id: "vitals",
      test: (value) => has(value, "vital") && !gap(value),
    },
    {
      id: "laboratory_results",
      test: (value) => has(value, "laboratory", "lab result"),
    },
    {
      id: "medications",
      test: (value) => has(value, "medicine", "medication") && !(has(value, "dosage", "dose") && gap(value)),
    },
  ];

  const ids = rules.filter((rule) => rule.test(text)).map((rule) => rule.id);
  if (ids.length === 1) {
    const id = ids[0];
    if (id && id in ASSISTANT_OPERATIONS) return { kind: "operation", id };
  }
  if (ids.length > 1) return { kind: "ambiguous", ids };
  return { kind: "unsupported", reason: "unknown" };
}

/** True when the sentence names a day, month, or year outside the selected range. */
export function questionDateConflict(question: string, from: string, to: string) {
  const text = normalize(question);
  const fromDate = from.slice(0, 10);
  const toDate = to.slice(0, 10);
  const isoDates = text.match(/\b\d{4}-\d{2}-\d{2}\b/g) ?? [];
  if (isoDates.some((day) => day < fromDate || day > toDate)) return true;

  const years = [...text.matchAll(/\b(19|20)\d{2}\b/g)].map((match) => Number(match[0]));
  const months = Object.entries(MONTHS)
    .filter(([name]) => text.includes(name))
    .map(([, month]) => month);
  const fromYear = Number(fromDate.slice(0, 4));
  const toYear = Number(toDate.slice(0, 4));
  const fromMonth = Number(fromDate.slice(5, 7));
  const toMonth = Number(toDate.slice(5, 7));

  if (years.some((year) => year < fromYear || year > toYear)) return true;
  if (months.length === 0) return false;

  const yearList = years.length > 0 ? years : [fromYear];
  return yearList.some((year) =>
    months.some((month) => {
      const stamp = year * 100 + month;
      const start = fromYear * 100 + fromMonth;
      const end = toYear * 100 + toMonth;
      return stamp < start || stamp > end;
    }),
  );
}
