import { completenessNote } from "@/lib/dashboard/completeness";
import {
  DASHBOARD_TIMEZONE,
  defaultDashboardPeriod,
  inclusiveDayCount,
  parseUtcDay,
  periodBounds,
} from "@/lib/dashboard/period";
import { resolveDashboardFacilities } from "@/lib/dashboard/scope";
import { questionDateConflict, matchAssistantQuestion } from "@/lib/assistant/match";
import { ASSISTANT_OPERATIONS, type AssistantOperationId } from "@/lib/assistant/operations";
import { assertAssistantNotRateLimited, AssistantRateLimitError } from "@/lib/assistant/rate-limit";
import { SIGNAL_LABEL, SURVEILLANCE_APPROVAL } from "@/lib/surveillance/rules";
import type { AuthenticatedUser } from "@/server/domain/auth-context";
import { AssistantServiceError } from "@/server/domain/assistant-errors";
import { DashboardServiceError } from "@/server/domain/dashboard-errors";
import { authorizedFacilityIds } from "@/server/domain/patient-errors";
import {
  countDiagnoses,
  countDiagnosesMissingCode,
  countDuplicateIdentifierGroups,
  countEncounters,
  countEncountersMissingComplaint,
  countEncountersWithoutDiagnosis,
  countEncountersWithoutVitals,
  countLaboratoryResults,
  countMedications,
  countMedicationsMissingDosage,
  countPatients,
  countVitals,
  countVitalsMissingBloodPressure,
  encountersByFacility,
  listScopedFacilities,
  surveillanceAlertGroups,
  surveillanceCaseGroups,
} from "@/server/repositories/dashboard.repository";
import { recordAuditEvent } from "@/server/services/audit.service";
import type { AuthzMeta } from "@/server/services/authorization.service";

const ZERO_MEANING =
  "A zero is a count of matching stored records in this reporting period. It is not a negative clinical finding and it does not mean a test or assessment was performed.";
const COUNT_NOTE =
  "Figures are raw recorded counts inside the authorized facility scope. They are not population-based rates.";

const UNSUPPORTED_MESSAGE: Record<"phi" | "sql" | "prediction" | "conclusion" | "unknown", string> = {
  phi: "Ask AfriCare does not look up individual patients, names, or identifier values.",
  sql: "Ask AfriCare does not run a query you type. Choose one of the listed questions.",
  prediction: "Risk scores are not produced here. A chart that is missing research features is not scored, and research predictions stay in Prediction lab.",
  conclusion: "This assistant counts stored rows. It does not decide that people are well, that an outbreak is confirmed, or that the records are complete.",
  unknown: "Ask AfriCare answers a fixed list of count questions. Try one of the examples.",
};

export type AssistantAnswer = {
  outcome: "answered";
  answer: string;
  operation: { id: AssistantOperationId; title: string };
  period: { from: string; to: string; timezone: string; inclusiveDays: number; appliesToCount: boolean };
  scope: {
    systemWide: false;
    label: string;
    facilityCount: number;
    facilities: Array<{ id: string; code: string; name: string }>;
  };
  counts: { recorded: number; incomplete: number | null };
  rows: Array<{ label: string; value: number }>;
  caveats: string[];
};

type Period = { from: string; to: string; fromDate: Date; toDate: Date; days: number };
type Range = { gte: Date; lte: Date };

export async function askAfriCare(
  user: AuthenticatedUser,
  input: { question: string; from?: string | undefined; to?: string | undefined; facilityId?: string | undefined },
  meta: AuthzMeta = {},
): Promise<AssistantAnswer> {
  try {
    assertAssistantNotRateLimited(user.id);
  } catch (error) {
    if (error instanceof AssistantRateLimitError) {
      await audit(user, meta, "DENIED", { reason: "rate_limit" });
      throw new AssistantServiceError(error.message, 429, "ASSISTANT_RATE_LIMITED");
    }
    throw error;
  }

  const match = matchAssistantQuestion(input.question);
  if (match.kind === "unsupported") {
    await audit(user, meta, "DENIED", { reason: match.reason });
    throw new AssistantServiceError(UNSUPPORTED_MESSAGE[match.reason], 422, "ASSISTANT_UNSUPPORTED", { reason: match.reason });
  }
  if (match.kind === "ambiguous") {
    const options = match.ids.map((id) => ({ id, title: ASSISTANT_OPERATIONS[id].title, example: ASSISTANT_OPERATIONS[id].example }));
    await audit(user, meta, "DENIED", { reason: "ambiguous", operations: match.ids });
    throw new AssistantServiceError(
      "That question matches more than one count. Ask for one of these.",
      422,
      "ASSISTANT_AMBIGUOUS",
      { options },
    );
  }

  const operation = ASSISTANT_OPERATIONS[match.id];
  const period = resolvePeriod(input);
  if (questionDateConflict(input.question, period.from, period.to)) {
    await audit(user, meta, "DENIED", { reason: "date_conflict", operation: match.id, from: period.from, to: period.to });
    throw new AssistantServiceError(
      "The sentence mentions a date outside the selected range. Ask AfriCare uses the date boxes, so change those dates or take the date out of the sentence.",
      422,
      "ASSISTANT_DATE_CONFLICT",
    );
  }

  let facilities;
  try {
    const assigned = await listScopedFacilities(authorizedFacilityIds(user));
    facilities = resolveDashboardFacilities(assigned, { facilityId: input.facilityId });
  } catch (error) {
    if (error instanceof DashboardServiceError) {
      await audit(user, meta, "DENIED", { reason: "scope", operation: match.id });
      throw new AssistantServiceError(error.message, error.status, error.code);
    }
    throw error;
  }

  const missing = operation.permissions.filter((permission) => !user.permissions.includes(permission));
  if (missing.length > 0) {
    await audit(user, meta, "DENIED", { reason: "permission", operation: match.id });
    throw new AssistantServiceError(
      "Your account does not include permission to read this. No count was returned.",
      403,
      "ASSISTANT_FORBIDDEN",
    );
  }

  const facilityIds = facilities.map((facility) => facility.id);
  const districtIds = [...new Set(facilities.map((facility) => facility.districtId))];
  const provinceIds = [...new Set(facilities.map((facility) => facility.provinceId))];
  const bounds = periodBounds(period.fromDate, period.toDate);
  const range = { gte: bounds.start, lte: bounds.end };
  const dateRange = { gte: period.fromDate, lte: period.toDate };
  const result = await runOperation(match.id, {
    question: input.question,
    facilityIds,
    facilities,
    districtIds,
    provinceIds,
    range,
    dateRange,
  });

  await audit(user, meta, "SUCCESS", {
    operation: match.id,
    from: period.from,
    to: period.to,
    facilityCount: facilities.length,
  });

  return {
    outcome: "answered",
    answer: result.answer,
    operation: { id: match.id, title: operation.title },
    period: {
      from: period.from,
      to: period.to,
      timezone: DASHBOARD_TIMEZONE,
      inclusiveDays: period.days,
      appliesToCount: result.appliesToCount,
    },
    scope: {
      systemWide: false,
      label: "Assigned facilities",
      facilityCount: facilities.length,
      facilities: facilities.map((facility) => ({ id: facility.id, code: facility.code, name: facility.name })),
    },
    counts: { recorded: result.recorded, incomplete: result.incomplete },
    rows: result.rows,
    caveats: result.caveats,
  };
}

function resolvePeriod(input: { from?: string | undefined; to?: string | undefined }): Period {
  const defaults = defaultDashboardPeriod();
  const from = input.from ?? defaults.from;
  const to = input.to ?? defaults.to;
  const fromDate = parseUtcDay(from);
  const toDate = parseUtcDay(to);
  if (!fromDate || !toDate || fromDate > toDate) {
    throw new AssistantServiceError("Date range is invalid.", 400, "ASSISTANT_INVALID_DATE");
  }
  const days = inclusiveDayCount(fromDate, toDate);
  if (days > 366) {
    throw new AssistantServiceError("Date range cannot exceed 366 days.", 400, "ASSISTANT_INVALID_DATE");
  }
  return { from, to, fromDate, toDate, days };
}

type RunContext = {
  question: string;
  facilityIds: string[];
  facilities: Array<{ id: string; name: string }>;
  districtIds: string[];
  provinceIds: string[];
  range: Range;
  dateRange: Range;
};

type RunResult = {
  answer: string;
  recorded: number;
  incomplete: number | null;
  appliesToCount: boolean;
  rows: Array<{ label: string; value: number }>;
  caveats: string[];
};

async function runOperation(id: AssistantOperationId, context: RunContext): Promise<RunResult> {
  const base = [ZERO_MEANING, COUNT_NOTE];
  if (id === "patient_registrations") {
    const recorded = await countPatients(context.facilityIds, context.range);
    return plain(recorded, `${recorded} patients were registered in the selected dates.`, base);
  }
  if (id === "patient_register_total") {
    const recorded = await countPatients(context.facilityIds);
    return {
      answer: `${recorded} patients are on the register at your assigned clinics.`,
      recorded,
      incomplete: null,
      appliesToCount: false,
      rows: [{ label: "On the register", value: recorded }],
      caveats: [
        "This count is every non-deleted patient registered at the assigned clinics. The selected dates were not applied.",
        COUNT_NOTE,
      ],
    };
  }
  if (id === "encounters") {
    const recorded = await countEncounters(context.facilityIds, context.range);
    return plain(recorded, `${recorded} visits were stored in the selected dates.`, base);
  }
  if (id === "visits_by_clinic") {
    const grouped = await encountersByFacility(context.facilityIds, context.range);
    const names = new Map(context.facilities.map((facility) => [facility.id, facility.name]));
    const rows = context.facilities.map((facility) => ({
      label: names.get(facility.id) ?? facility.name,
      value: grouped.find((row) => row.facilityId === facility.id)?._count._all ?? 0,
    }));
    const recorded = rows.reduce((sum, row) => sum + row.value, 0);
    return {
      answer: `${recorded} visits were stored across ${rows.length} assigned clinics.`,
      recorded,
      incomplete: null,
      appliesToCount: true,
      rows,
      caveats: base,
    };
  }
  if (id === "diagnoses") {
    const recorded = await countDiagnoses(context.facilityIds, context.dateRange);
    return plain(recorded, `${recorded} diagnoses were stored in the selected dates.`, base);
  }
  if (id === "vitals") {
    const recorded = await countVitals(context.facilityIds, context.range);
    return plain(recorded, `${recorded} vital-sign rows were stored in the selected dates.`, base);
  }
  if (id === "laboratory_results") {
    const recorded = await countLaboratoryResults(context.facilityIds, context.range);
    return plain(recorded, `${recorded} laboratory results were stored in the selected dates.`, base);
  }
  if (id === "medications") {
    const recorded = await countMedications(context.facilityIds, context.range);
    return plain(recorded, `${recorded} medicine rows were stored in the selected dates.`, base);
  }
  if (id === "duplicate_identifiers") {
    const incomplete = await countDuplicateIdentifierGroups(context.facilityIds);
    return {
      answer:
        incomplete === 0
          ? "No repeated identifier was found among patients at your assigned clinics. The identifier values are not shown."
          : `${incomplete} identifier values are shared by more than one patient at your assigned clinics. The values are not shown, and no records were merged.`,
      recorded: incomplete,
      incomplete,
      appliesToCount: false,
      rows: [{ label: "Repeated identifiers", value: incomplete }],
      caveats: [
        "This check is not limited to the selected dates. A zero means no repeated identifier was found in this clinic scope. It is not a national duplicate search.",
      ],
    };
  }
  if (id === "surveillance_cases") {
    const text = context.question.toLowerCase();
    const disease = text.includes("cholera") && !text.includes("typhoid")
      ? "CHOLERA"
      : text.includes("typhoid") && !text.includes("cholera")
        ? "TYPHOID"
        : undefined;
    const groups = await surveillanceCaseGroups(context.facilityIds, context.dateRange, disease);
    const recorded = groups.reduce((sum, row) => sum + row._count._all, 0);
    const eligibleRows = groups.filter((row) => row.caseClassification !== "DISCARDED");
    const eligible = eligibleRows.reduce((sum, row) => sum + row._count._all, 0);
    const byDisease = new Map<string, number>();
    for (const row of eligibleRows) {
      byDisease.set(row.disease, (byDisease.get(row.disease) ?? 0) + row._count._all);
    }
    const rows = [...byDisease.entries()].map(([label, value]) => ({ label, value }));
    return {
      answer: `${eligible} eligible surveillance cases were stored. ${recorded} cases were stored when discarded rows are included.`,
      recorded,
      incomplete: null,
      appliesToCount: true,
      rows,
      caveats: [ZERO_MEANING, COUNT_NOTE, SIGNAL_LABEL, SURVEILLANCE_APPROVAL],
    };
  }
  if (id === "surveillance_alerts") {
    const text = context.question.toLowerCase();
    const disease = text.includes("cholera") && !text.includes("typhoid")
      ? "CHOLERA"
      : text.includes("typhoid") && !text.includes("cholera")
        ? "TYPHOID"
        : undefined;
    const alertStatus = text.includes("active") ? "ACTIVE" as const : undefined;
    const groups = await surveillanceAlertGroups(context.districtIds, context.provinceIds, context.range, {
      ...(disease ? { disease } : {}),
      ...(alertStatus ? { alertStatus } : {}),
    });
    const rows = groups.map((row) => ({
      label: `${row.disease} ${row.status} ${row.geoLevel}`,
      value: row._count._all,
    }));
    const recorded = rows.reduce((sum, row) => sum + row.value, 0);
    return {
      answer: `${recorded} stored surveillance alerts matched this question.`,
      recorded,
      incomplete: null,
      appliesToCount: true,
      rows,
      caveats: [ZERO_MEANING, COUNT_NOTE, SIGNAL_LABEL, "Alert thresholds are provisional and are not an approved operational rule."],
    };
  }

  const quality = await qualityCounts(id, context);
  return {
    answer: quality.note,
    recorded: quality.recorded,
    incomplete: quality.incomplete,
    appliesToCount: true,
    rows: [
      { label: "Stored rows", value: quality.recorded },
      { label: "Rows missing a field", value: quality.incomplete },
    ],
    caveats: [ZERO_MEANING, "A missing field means the stored visit still lacks a detail such as vitals. Nothing was changed."],
  };
}

async function qualityCounts(id: AssistantOperationId, context: RunContext) {
  if (id === "visits_without_vitals") {
    const [recorded, incomplete] = await Promise.all([
      countEncounters(context.facilityIds, context.range),
      countEncountersWithoutVitals(context.facilityIds, context.range),
    ]);
    return { recorded, incomplete, note: completenessNote(recorded, incomplete, "have no vital-sign row.") };
  }
  if (id === "visits_without_diagnosis") {
    const [recorded, incomplete] = await Promise.all([
      countEncounters(context.facilityIds, context.range),
      countEncountersWithoutDiagnosis(context.facilityIds, context.range),
    ]);
    return { recorded, incomplete, note: completenessNote(recorded, incomplete, "have no diagnosis row.") };
  }
  if (id === "visits_missing_complaint") {
    const [recorded, incomplete] = await Promise.all([
      countEncounters(context.facilityIds, context.range),
      countEncountersMissingComplaint(context.facilityIds, context.range),
    ]);
    return { recorded, incomplete, note: completenessNote(recorded, incomplete, "have no chief complaint.") };
  }
  if (id === "vitals_missing_bp") {
    const [recorded, incomplete] = await Promise.all([
      countVitals(context.facilityIds, context.range),
      countVitalsMissingBloodPressure(context.facilityIds, context.range),
    ]);
    return { recorded, incomplete, note: completenessNote(recorded, incomplete, "are missing systolic or diastolic pressure.") };
  }
  if (id === "diagnoses_missing_code") {
    const [recorded, incomplete] = await Promise.all([
      countDiagnoses(context.facilityIds, context.dateRange),
      countDiagnosesMissingCode(context.facilityIds, context.dateRange),
    ]);
    return { recorded, incomplete, note: completenessNote(recorded, incomplete, "have a name but no diagnosis code.") };
  }
  const [recorded, incomplete] = await Promise.all([
    countMedications(context.facilityIds, context.range),
    countMedicationsMissingDosage(context.facilityIds, context.range),
  ]);
  return { recorded, incomplete, note: completenessNote(recorded, incomplete, "have no dosage text.") };
}

function plain(recorded: number, answer: string, caveats: string[]): RunResult {
  return {
    answer,
    recorded,
    incomplete: null,
    appliesToCount: true,
    rows: [{ label: "Stored rows", value: recorded }],
    caveats,
  };
}

async function audit(
  user: AuthenticatedUser,
  meta: AuthzMeta,
  outcome: "SUCCESS" | "DENIED",
  metadata: Record<string, string | number | string[]>,
) {
  await recordAuditEvent({
    actorUserId: user.id,
    action: "assistant.ask",
    entityType: "AssistantQuery",
    outcome,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    metadata,
  });
}
