import { createHash } from "node:crypto";

import { completenessNote } from "@/lib/dashboard/completeness";
import {
  DASHBOARD_TIMEZONE,
  MAX_REPORT_DAYS,
  defaultDashboardPeriod,
  inclusiveDayCount,
  parseUtcDay,
  periodBounds,
} from "@/lib/dashboard/period";
import { resolveDashboardFacilities } from "@/lib/dashboard/scope";
import {
  QUALITY_CATEGORIES,
  qualityState,
  qualityStateNote,
  type QualityCategoryId,
} from "@/lib/data-quality/categories";
import type { DataQualityQuery } from "@/lib/validation/data-quality";
import type { AuthenticatedUser } from "@/server/domain/auth-context";
import { DataQualityServiceError } from "@/server/domain/data-quality-errors";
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
  countMedications,
  countMedicationsMissingDosage,
  countVitals,
  countVitalsMissingBloodPressure,
  findScopedDiagnosisReview,
  findScopedEncounterReview,
  findScopedMedicationReview,
  findScopedVitalReview,
  listDiagnosesMissingCode,
  listDuplicateIdentifierRows,
  listEncountersMissingComplaint,
  listEncountersWithoutDiagnosis,
  listEncountersWithoutVitals,
  listMedicationsMissingDosage,
  listScopedFacilities,
  listVitalsMissingBloodPressure,
} from "@/server/repositories/dashboard.repository";
import { recordAuditEvent } from "@/server/services/audit.service";
import type { AuthzMeta } from "@/server/services/authorization.service";

type Range = { gte: Date; lte: Date };
type PatientLabel = { id: string; label: string };

export type QualityListItem = {
  id: string;
  category: QualityCategoryId;
  status: "open";
  occurredAt: string | null;
  facilityName: string;
  patient: PatientLabel | null;
  patients: PatientLabel[];
  href: string;
  identifierType: string | null;
  detail: string | null;
};

function labelPatient(patient: { id: string; firstName: string; surname: string }): PatientLabel {
  return { id: patient.id, label: `${patient.surname}, ${patient.firstName}` };
}

function canRead(user: AuthenticatedUser, category: QualityCategoryId) {
  return QUALITY_CATEGORIES[category].permissions.every((permission) => user.permissions.includes(permission));
}

function allowedCategories(user: AuthenticatedUser) {
  return (Object.keys(QUALITY_CATEGORIES) as QualityCategoryId[]).filter((category) => canRead(user, category));
}

export async function getDataQualityReport(user: AuthenticatedUser, query: DataQualityQuery, meta: AuthzMeta = {}) {
  const period = resolvePeriod(query);
  const facilities = await scopedFacilities(user, query.facilityId);
  const facilityIds = facilities.map((facility) => facility.id);
  const bounds = periodBounds(period.fromDate, period.toDate);
  const range = { gte: bounds.start, lte: bounds.end };
  const dateRange = { gte: period.fromDate, lte: period.toDate };
  const categories = [];
  for (const id of allowedCategories(user)) {
    const definition = QUALITY_CATEGORIES[id];
    const counts = await categoryCounts(id, facilityIds, range, dateRange);
    const state = qualityState(counts.recorded, counts.incomplete, definition.dated);
    categories.push({
      id,
      title: definition.title,
      missing: definition.missing,
      why: definition.why,
      action: definition.action,
      dated: definition.dated,
      recorded: counts.recorded,
      incomplete: counts.incomplete,
      state,
      note: definition.dated ? completenessNote(counts.recorded, counts.incomplete, "are incomplete.") : qualityStateNote(state),
    });
  }

  let list: {
    category: QualityCategoryId;
    page: number;
    pageSize: number;
    total: number;
    items: QualityListItem[];
  } | null = null;
  if (query.category) {
    if (!canRead(user, query.category)) {
      await audit(user, meta, "DENIED", { reason: "permission", category: query.category });
      throw new DataQualityServiceError("Your account cannot review this issue.", 403, "QUALITY_FORBIDDEN");
    }
    const definition = QUALITY_CATEGORIES[query.category];
    const counts = await categoryCounts(query.category, facilityIds, range, dateRange);
    const items = await categoryItems(query.category, facilityIds, range, dateRange, (query.page - 1) * query.pageSize, query.pageSize);
    list = {
      category: query.category,
      page: query.page,
      pageSize: query.pageSize,
      total: counts.incomplete,
      items,
    };
    if (!definition.dated) {
      list.total = counts.incomplete;
    }
  }

  await audit(user, meta, "SUCCESS", {
    category: query.category ?? "summary",
    from: period.from,
    to: period.to,
    facilityCount: facilities.length,
    page: query.page,
  });

  return {
    period: {
      from: period.from,
      to: period.to,
      timezone: DASHBOARD_TIMEZONE,
      inclusiveDays: period.days,
    },
    scope: {
      systemWide: false as const,
      facilityCount: facilities.length,
      facilities: facilities.map((facility) => ({ id: facility.id, name: facility.name })),
    },
    categories,
    list,
  };
}

export async function getDataQualityReview(
  user: AuthenticatedUser,
  category: QualityCategoryId,
  recordId: string,
  meta: AuthzMeta = {},
) {
  if (!canRead(user, category)) {
    await audit(user, meta, "DENIED", { reason: "permission", category });
    throw new DataQualityServiceError("Your account cannot review this issue.", 403, "QUALITY_FORBIDDEN");
  }
  const facilityIds = authorizedFacilityIds(user);
  const definition = QUALITY_CATEGORIES[category];
  const review = await reviewRecord(category, facilityIds, recordId);
  if (!review) {
    await audit(user, meta, "DENIED", { reason: "scope", category });
    throw new DataQualityServiceError("Record not found.", 404, "QUALITY_NOT_FOUND");
  }
  await audit(user, meta, "SUCCESS", { category, review: review.status });
  return {
    category,
    recordId,
    title: definition.title,
    missing: definition.missing,
    why: definition.why,
    action: definition.action,
    ...review,
  };
}

async function scopedFacilities(user: AuthenticatedUser, facilityId: string | undefined) {
  try {
    const assigned = await listScopedFacilities(authorizedFacilityIds(user));
    return resolveDashboardFacilities(assigned, { facilityId });
  } catch (error) {
    if (error instanceof DashboardServiceError) {
      throw new DataQualityServiceError(error.message, error.status, error.code);
    }
    throw error;
  }
}

function resolvePeriod(query: DataQualityQuery) {
  const defaults = defaultDashboardPeriod();
  const from = query.from ?? defaults.from;
  const to = query.to ?? defaults.to;
  const fromDate = parseUtcDay(from);
  const toDate = parseUtcDay(to);
  if (!fromDate || !toDate || fromDate > toDate) {
    throw new DataQualityServiceError("Date range is invalid.", 400, "QUALITY_INVALID_DATE");
  }
  const days = inclusiveDayCount(fromDate, toDate);
  if (days > MAX_REPORT_DAYS) {
    throw new DataQualityServiceError("Date range cannot exceed 366 days.", 400, "QUALITY_INVALID_DATE");
  }
  return { from, to, fromDate, toDate, days };
}

async function categoryCounts(id: QualityCategoryId, facilityIds: string[], range: Range, dateRange: Range) {
  if (id === "visits_without_vitals") {
    const [recorded, incomplete] = await Promise.all([
      countEncounters(facilityIds, range),
      countEncountersWithoutVitals(facilityIds, range),
    ]);
    return { recorded, incomplete };
  }
  if (id === "visits_without_diagnosis") {
    const [recorded, incomplete] = await Promise.all([
      countEncounters(facilityIds, range),
      countEncountersWithoutDiagnosis(facilityIds, range),
    ]);
    return { recorded, incomplete };
  }
  if (id === "visits_missing_complaint") {
    const [recorded, incomplete] = await Promise.all([
      countEncounters(facilityIds, range),
      countEncountersMissingComplaint(facilityIds, range),
    ]);
    return { recorded, incomplete };
  }
  if (id === "vitals_missing_bp") {
    const [recorded, incomplete] = await Promise.all([
      countVitals(facilityIds, range),
      countVitalsMissingBloodPressure(facilityIds, range),
    ]);
    return { recorded, incomplete };
  }
  if (id === "diagnoses_missing_code") {
    const [recorded, incomplete] = await Promise.all([
      countDiagnoses(facilityIds, dateRange),
      countDiagnosesMissingCode(facilityIds, dateRange),
    ]);
    return { recorded, incomplete };
  }
  if (id === "medications_missing_dosage") {
    const [recorded, incomplete] = await Promise.all([
      countMedications(facilityIds, range),
      countMedicationsMissingDosage(facilityIds, range),
    ]);
    return { recorded, incomplete };
  }
  const incomplete = await countDuplicateIdentifierGroups(facilityIds);
  return { recorded: incomplete, incomplete };
}

async function categoryItems(
  id: QualityCategoryId,
  facilityIds: string[],
  range: Range,
  dateRange: Range,
  skip: number,
  take: number,
): Promise<QualityListItem[]> {
  if (id === "visits_without_vitals") {
    const rows = await listEncountersWithoutVitals(facilityIds, range, skip, take);
    return rows.map((row) => encounterItem(id, row));
  }
  if (id === "visits_without_diagnosis") {
    const rows = await listEncountersWithoutDiagnosis(facilityIds, range, skip, take);
    return rows.map((row) => encounterItem(id, row));
  }
  if (id === "visits_missing_complaint") {
    const rows = await listEncountersMissingComplaint(facilityIds, range, skip, take);
    return rows.map((row) => encounterItem(id, row));
  }
  if (id === "vitals_missing_bp") {
    const rows = await listVitalsMissingBloodPressure(facilityIds, range, skip, take);
    return rows.map((row) => ({
      id: row.id,
      category: id,
      status: "open" as const,
      occurredAt: row.recordedAt.toISOString(),
      facilityName: row.encounter.facility.name,
      patient: labelPatient(row.patient),
      patients: [],
      href: `/encounters/${row.encounterId}`,
      identifierType: null,
      detail: null,
    }));
  }
  if (id === "diagnoses_missing_code") {
    const rows = await listDiagnosesMissingCode(facilityIds, dateRange, skip, take);
    return rows.map((row) => ({
      id: row.id,
      category: id,
      status: "open" as const,
      occurredAt: row.diagnosedAt.toISOString(),
      facilityName: row.encounter.facility.name,
      patient: labelPatient(row.patient),
      patients: [],
      href: `/encounters/${row.encounterId}`,
      identifierType: null,
      detail: null,
    }));
  }
  if (id === "medications_missing_dosage") {
    const rows = await listMedicationsMissingDosage(facilityIds, range, skip, take);
    return rows.map((row) => ({
      id: row.id,
      category: id,
      status: "open" as const,
      occurredAt: row.createdAt.toISOString(),
      facilityName: row.encounter.facility.name,
      patient: labelPatient(row.patient),
      patients: [],
      href: `/encounters/${row.encounterId}`,
      identifierType: null,
      detail: row.medicationName,
    }));
  }
  const rows = await listDuplicateIdentifierRows(facilityIds);
  const groups = new Map<string, QualityListItem>();
  for (const row of rows) {
    const key = `${row.identifierType}:${row.identifierValue}`;
    const current = groups.get(key) ?? {
      id: createHash("sha256").update(key).digest("hex").slice(0, 16),
      category: id,
      status: "open" as const,
      occurredAt: null,
      facilityName: row.patient.registeredFacility.name,
      patient: null,
      patients: [],
      href: `/patients/${row.patient.id}`,
      identifierType: row.identifierType,
      detail: row.identifierValue,
    };
    current.patients.push(labelPatient(row.patient));
    groups.set(key, current);
  }
  return [...groups.values()].sort((a, b) => a.id.localeCompare(b.id)).slice(skip, skip + take);
}

function encounterItem(
  category: QualityCategoryId,
  row: { id: string; encounterAt: Date; facility: { name: string }; patient: { id: string; firstName: string; surname: string } },
): QualityListItem {
  return {
    id: row.id,
    category,
    status: "open",
    occurredAt: row.encounterAt.toISOString(),
    facilityName: row.facility.name,
    patient: labelPatient(row.patient),
    patients: [],
    href: `/encounters/${row.id}`,
    identifierType: null,
    detail: null,
  };
}

async function reviewRecord(category: QualityCategoryId, facilityIds: string[], recordId: string) {
  if (category === "duplicate_identifiers") return null;
  if (category === "visits_without_vitals" || category === "visits_without_diagnosis" || category === "visits_missing_complaint") {
    const row = await findScopedEncounterReview(facilityIds, recordId);
    if (!row) return null;
    const base = {
      occurredAt: row.encounterAt.toISOString(),
      facilityName: row.facility.name,
      patient: labelPatient(row.patient),
      href: `/encounters/${row.id}`,
    };
    if (row.deletedAt) return { ...base, status: "not_applicable" as const };
    if (category === "visits_without_vitals") {
      return { ...base, status: row.vitalSigns.length === 0 ? "open" as const : "resolved" as const };
    }
    if (category === "visits_without_diagnosis") {
      return { ...base, status: row.diagnoses.length === 0 ? "open" as const : "resolved" as const };
    }
    const complaint = row.chiefComplaint?.trim() ?? "";
    return { ...base, status: complaint.length === 0 ? "open" as const : "resolved" as const };
  }
  if (category === "vitals_missing_bp") {
    const row = await findScopedVitalReview(facilityIds, recordId);
    if (!row || row.encounter.deletedAt) return row ? { occurredAt: row.recordedAt.toISOString(), facilityName: row.encounter.facility.name, patient: labelPatient(row.patient), href: `/encounters/${row.encounterId}`, status: "not_applicable" as const } : null;
    return {
      occurredAt: row.recordedAt.toISOString(),
      facilityName: row.encounter.facility.name,
      patient: labelPatient(row.patient),
      href: `/encounters/${row.encounterId}`,
      status: row.systolicBp === null || row.diastolicBp === null ? "open" as const : "resolved" as const,
    };
  }
  if (category === "diagnoses_missing_code") {
    const row = await findScopedDiagnosisReview(facilityIds, recordId);
    if (!row) return null;
    const base = {
      occurredAt: row.diagnosedAt.toISOString(),
      facilityName: row.encounter.facility.name,
      patient: labelPatient(row.patient),
      href: `/encounters/${row.encounterId}`,
    };
    if (row.deletedAt || row.encounter.deletedAt) return { ...base, status: "not_applicable" as const };
    return { ...base, status: row.diagnosisCode ? "resolved" as const : "open" as const };
  }
  const row = await findScopedMedicationReview(facilityIds, recordId);
  if (!row) return null;
  const base = {
    occurredAt: row.createdAt.toISOString(),
    facilityName: row.encounter.facility.name,
    patient: labelPatient(row.patient),
    href: `/encounters/${row.encounterId}`,
  };
  if (row.deletedAt || row.encounter.deletedAt) return { ...base, status: "not_applicable" as const };
  return { ...base, status: row.dosage && row.dosage.trim().length > 0 ? "resolved" as const : "open" as const };
}

async function audit(
  user: AuthenticatedUser,
  meta: AuthzMeta,
  outcome: "SUCCESS" | "DENIED",
  metadata: Record<string, string | number>,
) {
  await recordAuditEvent({
    actorUserId: user.id,
    action: "data_quality.read",
    entityType: "DataQualityReview",
    outcome,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    metadata,
  });
}
