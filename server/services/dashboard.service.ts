import { PERMISSIONS, ROLES } from "@/lib/auth/constants";
import {
  DASHBOARD_TIMEZONE,
  MAX_REPORT_DAYS,
  overviewDashboardPeriod,
  inclusiveDayCount,
  parseUtcDay,
  periodBounds,
} from "@/lib/dashboard/period";
import { resolveDashboardFacilities, uniqueDistricts } from "@/lib/dashboard/scope";
import { completenessNote } from "@/lib/dashboard/completeness";
import { bucketByMonth } from "@/lib/dashboard/series";
import { FEATURE_COMPATIBILITY } from "@/lib/risk/feature-compatibility";
import { SIGNAL_LABEL } from "@/lib/surveillance/rules";
import type { DashboardQuery } from "@/lib/validation/dashboard";
import type { AuthenticatedUser } from "@/server/domain/auth-context";
import { DashboardServiceError } from "@/server/domain/dashboard-errors";
import { authorizedFacilityIds } from "@/server/domain/patient-errors";
import {
  bucketCaseMonths,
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
  countRiskAssessments,
  countVitals,
  countVitalsMissingBloodPressure,
  diagnosisNameCounts,
  listDiagnosisTimes,
  encountersByFacility,
  listEncounterTimes,
  listLaboratoryTimes,
  listMedicationTimes,
  listPatientCreatedAt,
  listScopedFacilities,
  recentEncounters,
  recentRiskAssessments,
  recentSurveillanceAlerts,
  riskAssessmentsByDisease,
  riskPredictionsByClass,
  surveillanceAlertGroups,
  surveillanceCaseGroups,
} from "@/server/repositories/dashboard.repository";
import { prisma } from "@/lib/db/prisma";
import { recordAuditEvent } from "@/server/services/audit.service";
import { requireAuthenticatedUser, type AuthzMeta } from "@/server/services/authorization.service";

const ZERO_MEANING =
  "A zero is a count of matching stored records in this reporting period. It is not a negative clinical finding and it does not mean a test or assessment was performed.";

const COUNT_NOTE =
  "Figures are raw recorded counts inside the authorized facility scope. They are not population-based rates.";

const NCD_LIMITATION =
  "Registered research models cannot currently score ordinary clinical records when required features are missing. Stored classifications below are historical outputs only. They are not a diagnosis, and they are not clinically validated for practice in Zimbabwe.";

function has(user: AuthenticatedUser, permission: string) {
  return user.permissions.includes(permission as (typeof user.permissions)[number]);
}

function showExecutive(user: AuthenticatedUser) {
  return user.roles.includes(ROLES.SYSTEM_ADMIN) || has(user, PERMISSIONS.FACILITY_MANAGE);
}

export async function getDashboardReport(
  user: AuthenticatedUser,
  query: DashboardQuery,
  meta: AuthzMeta = {},
  action: "dashboard.read" | "dashboard.export" = "dashboard.read",
) {
  const period = resolvePeriod(query);
  const assigned = await listScopedFacilities(authorizedFacilityIds(user));
  const facilities = resolveDashboardFacilities(assigned, query);
  const facilityIds = facilities.map((facility) => facility.id);
  const districtIds = [...new Set(facilities.map((facility) => facility.districtId))];
  const provinceIds = [...new Set(facilities.map((facility) => facility.provinceId))];
  const bounds = periodBounds(period.fromDate, period.toDate);
  const range = { gte: bounds.start, lte: bounds.end };
  const dateRange = { gte: period.fromDate, lte: period.toDate };

  const base = {
    period: { from: period.from, to: period.to, timezone: DASHBOARD_TIMEZONE, inclusiveDays: period.days },
    scope: {
      systemWide: false as const,
      label: "Assigned facilities",
      facilityCount: facilities.length,
      facilities: facilities.map((facility) => ({
        id: facility.id,
        code: facility.code,
        name: facility.name,
        districtId: facility.districtId,
        districtCode: facility.districtCode,
        districtName: facility.districtName,
      })),
      districts: uniqueDistricts(assigned),
      note: "AfriCare does not grant data outside a user's assigned facilities, including for system administrators.",
    },
    definitions: {
      zeroMeaning: ZERO_MEANING,
      counts: COUNT_NOTE,
      signalLabel: SIGNAL_LABEL,
    },
  };

  const [executive, clinical, ncd, surveillance, analytics] = await Promise.all([
    showExecutive(user)
      ? executiveSection(user, facilityIds, facilities, districtIds, provinceIds, range, dateRange)
      : Promise.resolve(null),
    clinicalAllowed(user)
      ? clinicalSection(user, facilityIds, facilities, range, dateRange)
      : Promise.resolve(null),
    has(user, PERMISSIONS.RISK_ASSESSMENT_READ) ? ncdSection(facilityIds, range) : Promise.resolve(null),
    has(user, PERMISSIONS.SURVEILLANCE_READ)
      ? surveillanceSection(facilityIds, districtIds, provinceIds, dateRange, range, query)
      : Promise.resolve(null),
    analyticsSection(user, facilityIds, range, dateRange),
  ]);

  const report = {
    ...base,
    ...(executive ? { executive } : {}),
    ...(clinical ? { clinical } : {}),
    ...(ncd ? { ncd } : {}),
    ...(surveillance ? { surveillance } : {}),
    ...(analytics ? { analytics } : {}),
  };

  const sections = [
    executive ? "executive" : null,
    clinical ? "clinical" : null,
    ncd ? "ncd" : null,
    surveillance ? "surveillance" : null,
  ].filter((section): section is string => section !== null);

  await recordAuditEvent({
    actorUserId: user.id,
    action,
    entityType: "Dashboard",
    outcome: "SUCCESS",
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    metadata: {
      sections,
      from: period.from,
      to: period.to,
      facilityCount: facilities.length,
    },
  });

  return report;
}

function resolvePeriod(query: DashboardQuery) {
  const defaults = overviewDashboardPeriod();
  const from = query.from ?? defaults.from;
  const to = query.to ?? defaults.to;
  const fromDate = parseUtcDay(from);
  const toDate = parseUtcDay(to);
  if (!fromDate || !toDate) {
    throw new DashboardServiceError("Date range is invalid.", 400, "DASHBOARD_INVALID_DATE");
  }
  if (fromDate > toDate) {
    throw new DashboardServiceError("Date range is invalid.", 400, "DASHBOARD_INVALID_DATE");
  }
  const days = inclusiveDayCount(fromDate, toDate);
  if (days > MAX_REPORT_DAYS) {
    throw new DashboardServiceError("Date range cannot exceed 366 days.", 400, "DASHBOARD_INVALID_DATE");
  }
  return { from, to, fromDate, toDate, days };
}

function clinicalAllowed(user: AuthenticatedUser) {
  return (
    has(user, PERMISSIONS.ENCOUNTER_READ) ||
    has(user, PERMISSIONS.VITAL_READ) ||
    has(user, PERMISSIONS.DIAGNOSIS_READ) ||
    has(user, PERMISSIONS.LAB_RESULT_READ)
  );
}

async function executiveSection(
  user: AuthenticatedUser,
  facilityIds: string[],
  facilities: Array<{ id: string; code: string; name: string }>,
  districtIds: string[],
  provinceIds: string[],
  range: { gte: Date; lte: Date },
  dateRange: { gte: Date; lte: Date },
) {
  const canReadSurveillance = has(user, PERMISSIONS.SURVEILLANCE_READ);
  const [registeredTotal, registeredInPeriod, encounters, activity, diagnoses, laboratoryResults, surveillanceCases, alertRows] =
    await Promise.all([
      has(user, PERMISSIONS.PATIENT_READ) ? countPatients(facilityIds) : Promise.resolve(null),
      has(user, PERMISSIONS.PATIENT_READ) ? countPatients(facilityIds, range) : Promise.resolve(null),
      has(user, PERMISSIONS.ENCOUNTER_READ) ? countEncounters(facilityIds, range) : Promise.resolve(null),
      has(user, PERMISSIONS.ENCOUNTER_READ) ? encountersByFacility(facilityIds, range) : Promise.resolve(null),
      has(user, PERMISSIONS.DIAGNOSIS_READ) ? countDiagnoses(facilityIds, dateRange) : Promise.resolve(null),
      has(user, PERMISSIONS.LAB_RESULT_READ) ? countLaboratoryResults(facilityIds, range) : Promise.resolve(null),
      canReadSurveillance ? surveillanceCaseGroups(facilityIds, dateRange) : Promise.resolve(null),
      canReadSurveillance ? surveillanceAlertGroups(districtIds, provinceIds, range, {}) : Promise.resolve(null),
    ]);

  const names = new Map(facilities.map((facility) => [facility.id, facility]));
  return {
    label: "Authorized-scope executive indicators",
    systemWide: false as const,
    ...(registeredTotal === null
      ? {}
      : { patients: { registeredTotal, registeredInPeriod: registeredInPeriod ?? 0 } }),
    ...(encounters === null ? {} : { encounters: { recordedInPeriod: encounters } }),
    ...(activity === null
      ? {}
      : {
          facilityActivity: activity.map((row) => ({
            facility: names.get(row.facilityId) ?? { id: row.facilityId, code: row.facilityId, name: "Facility" },
            encounterCount: row._count._all,
          })),
        }),
    ...(diagnoses === null ? {} : { diagnoses: { recordedInPeriod: diagnoses } }),
    ...(laboratoryResults === null ? {} : { laboratoryResults: { recordedInPeriod: laboratoryResults } }),
    ...(surveillanceCases === null
      ? {}
      : {
          surveillance: {
            recordedCasesInPeriod: surveillanceCases.reduce((sum, row) => sum + row._count._all, 0),
            eligibleCasesInPeriod: surveillanceCases
              .filter((row) => row.caseClassification !== "DISCARDED")
              .reduce((sum, row) => sum + row._count._all, 0),
            alertsInPeriod: (alertRows ?? []).reduce((sum, row) => sum + row._count._all, 0),
          },
        }),
  };
}

async function clinicalSection(
  user: AuthenticatedUser,
  facilityIds: string[],
  facilities: Array<{ id: string; name: string }>,
  range: { gte: Date; lte: Date },
  dateRange: { gte: Date; lte: Date },
) {
  const names = new Map(facilities.map((facility) => [facility.id, facility.name]));
  const [encounters, recent, vitals, diagnoses, laboratoryResults, quality] = await Promise.all([
    has(user, PERMISSIONS.ENCOUNTER_READ) ? countEncounters(facilityIds, range) : Promise.resolve(null),
    has(user, PERMISSIONS.ENCOUNTER_READ) ? recentEncounters(facilityIds, range) : Promise.resolve(null),
    has(user, PERMISSIONS.VITAL_READ) ? countVitals(facilityIds, range) : Promise.resolve(null),
    has(user, PERMISSIONS.DIAGNOSIS_READ) ? countDiagnoses(facilityIds, dateRange) : Promise.resolve(null),
    has(user, PERMISSIONS.LAB_RESULT_READ) ? countLaboratoryResults(facilityIds, range) : Promise.resolve(null),
    dataQuality(user, facilityIds, range, dateRange),
  ]);
  return {
    label: "Clinical activity in the reporting period",
    ...(encounters === null || recent === null
      ? {}
      : {
          encounters: {
            recordedInPeriod: encounters,
            recent: recent.map((row) => ({
              id: row.id,
              encounterType: row.encounterType,
              status: row.status,
              encounterAt: row.encounterAt.toISOString(),
              facilityName: names.get(row.facility.id) ?? row.facility.name,
            })),
          },
        }),
    ...(vitals === null ? {} : { vitalSignRecords: { recordedInPeriod: vitals } }),
    ...(diagnoses === null ? {} : { diagnoses: { recordedInPeriod: diagnoses } }),
    ...(laboratoryResults === null ? {} : { laboratoryResults: { recordedInPeriod: laboratoryResults } }),
    ...(quality.length === 0 ? {} : { dataQuality: { meaning: QUALITY_MEANING, items: quality } }),
  };
}

const QUALITY_MEANING =
  "Charts to complete is a work list: a stored visit or row is missing a field such as vitals or a diagnosis code. A recorded count of zero means nothing was stored in these dates. Neither number is a clinical finding, and nothing is filled in automatically.";

async function dataQuality(
  user: AuthenticatedUser,
  facilityIds: string[],
  range: { gte: Date; lte: Date },
  dateRange: { gte: Date; lte: Date },
) {
  const items: Array<{ id: string; title: string; recorded: number; incomplete: number; note: string }> = [];
  if (has(user, PERMISSIONS.ENCOUNTER_READ) && has(user, PERMISSIONS.VITAL_READ)) {
    const [recorded, incomplete] = await Promise.all([
      countEncounters(facilityIds, range),
      countEncountersWithoutVitals(facilityIds, range),
    ]);
    items.push({
      id: "visits-without-vitals",
      title: "Visits without vital signs",
      recorded,
      incomplete,
      note: completenessNote(recorded, incomplete, "have no vital-sign row."),
    });
  }
  if (has(user, PERMISSIONS.ENCOUNTER_READ) && has(user, PERMISSIONS.DIAGNOSIS_READ)) {
    const [recorded, incomplete] = await Promise.all([
      countEncounters(facilityIds, range),
      countEncountersWithoutDiagnosis(facilityIds, range),
    ]);
    items.push({
      id: "visits-without-diagnosis",
      title: "Visits without a diagnosis",
      recorded,
      incomplete,
      note: completenessNote(recorded, incomplete, "have no diagnosis row."),
    });
  }
  if (has(user, PERMISSIONS.ENCOUNTER_READ)) {
    const [recorded, incomplete] = await Promise.all([
      countEncounters(facilityIds, range),
      countEncountersMissingComplaint(facilityIds, range),
    ]);
    items.push({
      id: "visits-missing-complaint",
      title: "Visits without a reason for the visit",
      recorded,
      incomplete,
      note: completenessNote(recorded, incomplete, "have no chief complaint."),
    });
  }
  if (has(user, PERMISSIONS.VITAL_READ)) {
    const [recorded, incomplete] = await Promise.all([
      countVitals(facilityIds, range),
      countVitalsMissingBloodPressure(facilityIds, range),
    ]);
    items.push({
      id: "vitals-missing-bp",
      title: "Vital-sign rows missing blood pressure",
      recorded,
      incomplete,
      note: completenessNote(recorded, incomplete, "are missing systolic or diastolic pressure."),
    });
  }
  if (has(user, PERMISSIONS.DIAGNOSIS_READ)) {
    const [recorded, incomplete] = await Promise.all([
      countDiagnoses(facilityIds, dateRange),
      countDiagnosesMissingCode(facilityIds, dateRange),
    ]);
    items.push({
      id: "diagnoses-missing-code",
      title: "Diagnoses without a code",
      recorded,
      incomplete,
      note: completenessNote(recorded, incomplete, "have a name but no diagnosis code."),
    });
  }
  if (has(user, PERMISSIONS.MEDICATION_READ)) {
    const [recorded, incomplete] = await Promise.all([
      countMedications(facilityIds, range),
      countMedicationsMissingDosage(facilityIds, range),
    ]);
    items.push({
      id: "medications-missing-dosage",
      title: "Medicines without a dosage",
      recorded,
      incomplete,
      note: completenessNote(recorded, incomplete, "have no dosage text."),
    });
  }
  if (has(user, PERMISSIONS.PATIENT_READ)) {
    const incomplete = await countDuplicateIdentifierGroups(facilityIds);
    items.push({
      id: "duplicate-identifiers",
      title: "Repeated patient identifiers",
      recorded: incomplete,
      incomplete,
      note:
        incomplete === 0
          ? "No repeated identifier was found among patients registered at your clinics. This is not a search of every person in the country."
          : `${incomplete} identifier values are shared by more than one patient at your clinics. The values are not shown here. No records were merged.`,
    });
  }
  return items;
}

async function analyticsSection(
  user: AuthenticatedUser,
  facilityIds: string[],
  range: { gte: Date; lte: Date },
  dateRange: { gte: Date; lte: Date },
) {
  const [registrations, visits, laboratories, medications, diagnoses, diagnosisTimes] = await Promise.all([
    has(user, PERMISSIONS.PATIENT_READ) ? listPatientCreatedAt(facilityIds, range) : Promise.resolve(null),
    has(user, PERMISSIONS.ENCOUNTER_READ) ? listEncounterTimes(facilityIds, range) : Promise.resolve(null),
    has(user, PERMISSIONS.LAB_RESULT_READ) ? listLaboratoryTimes(facilityIds, range) : Promise.resolve(null),
    has(user, PERMISSIONS.MEDICATION_READ) ? listMedicationTimes(facilityIds, range) : Promise.resolve(null),
    has(user, PERMISSIONS.DIAGNOSIS_READ) ? diagnosisNameCounts(facilityIds, dateRange) : Promise.resolve(null),
    has(user, PERMISSIONS.DIAGNOSIS_READ) ? listDiagnosisTimes(facilityIds, dateRange) : Promise.resolve(null),
  ]);
  const series = {
    ...(registrations === null ? {} : { registrations: bucketByMonth(registrations) }),
    ...(visits === null ? {} : { visits: bucketByMonth(visits) }),
    ...(laboratories === null ? {} : { laboratories: bucketByMonth(laboratories) }),
    ...(medications === null ? {} : { medications: bucketByMonth(medications) }),
    ...(diagnoses === null ? {} : { diagnoses }),
    ...(diagnosisTimes === null ? {} : { diagnosisMonths: bucketByMonth(diagnosisTimes) }),
  };
  return Object.keys(series).length === 0 ? null : series;
}

async function ncdSection(facilityIds: string[], range: { gte: Date; lte: Date }) {
  const [assessments, byDisease, byClass, recent] = await Promise.all([
    countRiskAssessments(facilityIds, range),
    riskAssessmentsByDisease(facilityIds, range),
    riskPredictionsByClass(facilityIds, range),
    recentRiskAssessments(facilityIds, range),
  ]);
  return {
    label: "Stored NCD risk assessments",
    limitation: NCD_LIMITATION,
    assessmentsInPeriod: assessments,
    byDisease: byDisease.map((row) => ({ disease: row.disease, assessmentCount: row._count._all })),
    storedClassifications: byClass.map((row) => ({
      disease: row.disease,
      modelId: row.modelName,
      classification: row.riskClassification,
      count: row._count._all,
    })),
    modelUsage: [...new Set(byClass.map((row) => row.modelName))].map((modelId) => ({
      modelId,
      predictionCount: byClass
        .filter((row) => row.modelName === modelId)
        .reduce((sum, row) => sum + row._count._all, 0),
    })),
    history: recent.map((row) => ({
      id: row.id,
      status: row.status,
      assessedAt: row.assessedAt.toISOString(),
      diseases: row.diseases.map((disease) => disease.disease),
      models: [...new Set(row.predictions.map((prediction) => prediction.modelName))],
    })),
    compatibility: FEATURE_COMPATIBILITY.map((item) => ({
      disease: item.disease,
      safeFullMapping: item.safeFullMapping,
      modelIds: item.modelIds,
    })),
  };
}

async function surveillanceSection(
  facilityIds: string[],
  districtIds: string[],
  provinceIds: string[],
  dateRange: { gte: Date; lte: Date },
  range: { gte: Date; lte: Date },
  query: DashboardQuery,
) {
  const filters = {
    ...(query.disease ? { disease: query.disease } : {}),
    ...(query.alertStatus ? { alertStatus: query.alertStatus } : {}),
  };
  const [cases, alerts, recent] = await Promise.all([
    surveillanceCaseGroups(facilityIds, dateRange, query.disease),
    surveillanceAlertGroups(districtIds, provinceIds, range, filters),
    recentSurveillanceAlerts(districtIds, provinceIds, range, filters),
  ]);
  const districtIdsInCases = [...new Set(cases.map((row) => row.districtId))];
  const provinceIdsInCases = [...new Set(cases.map((row) => row.provinceId))];
  const [districts, provinces] = await Promise.all([
    districtIdsInCases.length === 0
      ? Promise.resolve([])
      : prisma.district.findMany({
          where: { id: { in: districtIdsInCases } },
          select: { id: true, code: true, name: true },
        }),
    provinceIdsInCases.length === 0
      ? Promise.resolve([])
      : prisma.province.findMany({
          where: { id: { in: provinceIdsInCases } },
          select: { id: true, code: true, name: true },
        }),
  ]);
  const districtName = new Map(districts.map((row) => [row.id, row]));
  const provinceName = new Map(provinces.map((row) => [row.id, row]));
  const byArea = new Map<string, { disease: string; district: string; province: string; eligibleCount: number; recordedCount: number }>();
  for (const row of cases) {
    const key = `${row.disease}:${row.districtId}:${row.provinceId}`;
    const current = byArea.get(key) ?? {
      disease: row.disease,
      district: districtName.get(row.districtId)?.name ?? row.districtId,
      province: provinceName.get(row.provinceId)?.name ?? row.provinceId,
      eligibleCount: 0,
      recordedCount: 0,
    };
    current.recordedCount += row._count._all;
    if (row.caseClassification !== "DISCARDED") current.eligibleCount += row._count._all;
    byArea.set(key, current);
  }
  const statusCounts = { ACTIVE: 0, ACKNOWLEDGED: 0, RESOLVED: 0, DISMISSED: 0 };
  for (const row of alerts) {
    statusCounts[row.status] += row._count._all;
  }
  return {
    label: "Cholera and typhoid surveillance",
    signalLabel: SIGNAL_LABEL,
    countsAreNotRates: true as const,
    byDisease: (["CHOLERA", "TYPHOID"] as const)
      .filter((disease) => !query.disease || query.disease === disease)
      .map((disease) => ({
        disease,
        recordedCount: cases.filter((row) => row.disease === disease).reduce((sum, row) => sum + row._count._all, 0),
        eligibleCount: cases
          .filter((row) => row.disease === disease && row.caseClassification !== "DISCARDED")
          .reduce((sum, row) => sum + row._count._all, 0),
      })),
    byArea: [...byArea.values()],
    trends: bucketCaseMonths(cases),
    alerts: {
      ...statusCounts,
      recent: recent.map((row) => ({
        id: row.id,
        disease: row.disease,
        geoLevel: row.geoLevel,
        status: row.status,
        alertLevel: row.alertLevel,
        observedCaseCount: row.observedCaseCount,
        thresholdValue: row.thresholdValue,
        detectedAt: row.detectedAt.toISOString(),
        area: row.district?.name ?? row.province?.name ?? row.geoLevel,
        signalLabel: SIGNAL_LABEL,
      })),
    },
  };
}

export function dashboardToCsv(report: Awaited<ReturnType<typeof getDashboardReport>>) {
  const lines = ["section,metric,dimension,value"];
  const push = (section: string, metric: string, dimension: string, value: string | number) => {
    lines.push([section, metric, dimension, String(value)].map(csvCell).join(","));
  };
  push("period", "from", "", report.period.from);
  push("period", "to", "", report.period.to);
  push("scope", "facility_count", report.scope.label, report.scope.facilityCount);
  if (report.executive?.patients) {
    push("executive", "patients_registered_total", "", report.executive.patients.registeredTotal);
    push("executive", "patients_registered_in_period", "", report.executive.patients.registeredInPeriod);
  }
  if (report.executive?.encounters) {
    push("executive", "encounters_in_period", "", report.executive.encounters.recordedInPeriod);
  }
  if (report.clinical?.dataQuality) {
    for (const item of report.clinical.dataQuality.items) {
      push("data_quality", item.id, "incomplete", item.incomplete);
      push("data_quality", item.id, "recorded", item.recorded);
    }
  }
  if (report.clinical?.vitalSignRecords) {
    push("clinical", "vital_records_in_period", "", report.clinical.vitalSignRecords.recordedInPeriod);
  }
  if (report.ncd) {
    push("ncd", "assessments_in_period", "", report.ncd.assessmentsInPeriod);
    for (const row of report.ncd.storedClassifications) {
      push("ncd", "stored_classification", `${row.disease}:${row.modelId}:${row.classification}`, row.count);
    }
  }
  if (report.surveillance) {
    for (const row of report.surveillance.byDisease) {
      push("surveillance", "eligible_cases", row.disease, row.eligibleCount);
    }
    for (const row of report.surveillance.byArea) {
      push("surveillance", "eligible_cases_by_area", `${row.disease}:${row.district}`, row.eligibleCount);
    }
    for (const row of report.surveillance.trends) {
      push("surveillance", "eligible_cases_by_month", `${row.month}:${row.disease}`, row.eligibleCount);
    }
    push("surveillance", "alerts_active", "", report.surveillance.alerts.ACTIVE);
  }
  if (report.analytics?.registrations) {
    for (const row of report.analytics.registrations) push("analytics", "registrations_by_month", row.month, row.count);
  }
  if (report.analytics?.visits) {
    for (const row of report.analytics.visits) push("analytics", "visits_by_month", row.month, row.count);
  }
  if (report.analytics?.laboratories) {
    for (const row of report.analytics.laboratories) push("analytics", "laboratory_results_by_month", row.month, row.count);
  }
  if (report.analytics?.medications) {
    for (const row of report.analytics.medications) push("analytics", "medicines_by_month", row.month, row.count);
  }
  if (report.analytics?.diagnoses) {
    for (const row of report.analytics.diagnoses) push("analytics", "diagnosis_name", row.name, row.count);
  }
  if (report.analytics?.diagnosisMonths) {
    for (const row of report.analytics.diagnosisMonths) push("analytics", "diagnoses_by_month", row.month, row.count);
  }
  return `${lines.join("\n")}\n`;
}

function csvCell(value: string) {
  if (/[",\n]/.test(value)) return `"${value.replaceAll('"', '""')}"`;
  return value;
}

export async function requireDashboardUser(sessionToken: string | undefined | null, meta: AuthzMeta) {
  return requireAuthenticatedUser(sessionToken, meta);
}
