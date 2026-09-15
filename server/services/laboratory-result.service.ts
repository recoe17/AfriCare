import { PERMISSIONS } from "@/lib/auth/constants";
import type {
  CreateLaboratoryResultInput,
  ListLaboratoryResultsQuery,
} from "@/lib/validation/laboratory-result";
import type { AuthenticatedUser } from "@/server/domain/auth-context";
import { LaboratoryResultServiceError } from "@/server/domain/laboratory-result-errors";
import {
  assertFacilityInScope,
  authorizedFacilityIds,
} from "@/server/domain/patient-errors";
import { assertPatientMatchesParent } from "@/server/domain/schema-invariants";
import { findEncounterForClinicalChild } from "@/server/repositories/encounter.repository";
import {
  createLaboratoryResultRecord,
  findLaboratoryResultByIdInFacilities,
  findLaboratoryResultsForPatientPaged,
} from "@/server/repositories/laboratory-result.repository";
import { findPatientByIdInFacilities } from "@/server/repositories/patient.repository";
import { recordAuditEvent } from "@/server/services/audit.service";
import {
  requirePermission,
  requirePermissionInFacility,
  type AuthzMeta,
} from "@/server/services/authorization.service";

function decimalToNumber(
  value: { toNumber(): number } | number | null | undefined,
): number | null {
  if (value == null) return null;
  if (typeof value === "number") return value;
  return value.toNumber();
}

function toDto(
  result: NonNullable<Awaited<ReturnType<typeof findLaboratoryResultByIdInFacilities>>>,
) {
  return {
    id: result.id,
    patientId: result.patientId,
    encounterId: result.encounterId,
    facilityId: result.facilityId,
    testName: result.testName,
    testCode: result.testCode,
    numericValue: decimalToNumber(result.numericValue),
    textualValue: result.textualValue,
    unit: result.unit,
    referenceRange: result.referenceRange,
    abnormalFlag: result.abnormalFlag,
    resultedAt: result.resultedAt.toISOString(),
    notes: result.notes,
    createdAt: result.createdAt.toISOString(),
    updatedAt: result.updatedAt.toISOString(),
    recordedBy: result.recordedBy,
    facility: result.facility,
    encounter: {
      id: result.encounter.id,
      facilityId: result.encounter.facilityId,
      status: result.encounter.status,
      encounterAt: result.encounter.encounterAt.toISOString(),
      facility: result.encounter.facility,
    },
  };
}

async function resolveAccessiblePatient(user: AuthenticatedUser, patientId: string) {
  const facilityIds = authorizedFacilityIds(user);
  const patient = await findPatientByIdInFacilities(patientId, facilityIds);
  if (!patient) {
    throw new LaboratoryResultServiceError("Patient not found.", 404, "NOT_FOUND");
  }
  return patient;
}

async function assertEncounterWritable(
  user: AuthenticatedUser,
  encounterId: string,
  meta: AuthzMeta,
) {
  const facilityIds = authorizedFacilityIds(user);
  const encounter = await findEncounterForClinicalChild(encounterId, facilityIds);
  if (!encounter) {
    throw new LaboratoryResultServiceError(
      "Encounter not found.",
      404,
      "ENCOUNTER_NOT_FOUND",
    );
  }
  await requirePermissionInFacility(
    user,
    PERMISSIONS.LAB_RESULT_CREATE,
    encounter.facilityId,
    meta,
  );
  if (!encounter.patient.isActive || encounter.patient.deletedAt) {
    throw new LaboratoryResultServiceError(
      "Cannot record a laboratory result for an inactive patient.",
      400,
      "PATIENT_INACTIVE",
    );
  }
  if (encounter.status === "CANCELLED") {
    throw new LaboratoryResultServiceError(
      "Cannot record a laboratory result on a cancelled encounter.",
      409,
      "ENCOUNTER_CANCELLED",
    );
  }
  return encounter;
}

export async function listPatientLaboratoryResults(
  user: AuthenticatedUser,
  patientId: string,
  query: ListLaboratoryResultsQuery,
  meta: AuthzMeta = {},
) {
  await requirePermission(user, PERMISSIONS.LAB_RESULT_READ, meta);
  const patient = await resolveAccessiblePatient(user, patientId);
  await requirePermissionInFacility(
    user,
    PERMISSIONS.LAB_RESULT_READ,
    patient.registeredFacilityId,
    meta,
  );

  const facilityIds = authorizedFacilityIds(user);
  const skip = (query.page - 1) * query.pageSize;
  const { total, items } = await findLaboratoryResultsForPatientPaged({
    patientId,
    facilityIds,
    encounterId: query.encounterId,
    skip,
    take: query.pageSize,
  });

  return {
    items: items.map(toDto),
    page: query.page,
    pageSize: query.pageSize,
    total,
    totalPages: Math.max(1, Math.ceil(total / query.pageSize) || 1),
  };
}

export async function listEncounterLaboratoryResults(
  user: AuthenticatedUser,
  encounterId: string,
  query: ListLaboratoryResultsQuery,
  meta: AuthzMeta = {},
) {
  const facilityIds = authorizedFacilityIds(user);
  const encounter = await findEncounterForClinicalChild(encounterId, facilityIds);
  if (!encounter) {
    throw new LaboratoryResultServiceError(
      "Encounter not found.",
      404,
      "ENCOUNTER_NOT_FOUND",
    );
  }
  return listPatientLaboratoryResults(
    user,
    encounter.patientId,
    { ...query, encounterId },
    meta,
  );
}

export async function getLaboratoryResultById(
  user: AuthenticatedUser,
  resultId: string,
  meta: AuthzMeta = {},
) {
  await requirePermission(user, PERMISSIONS.LAB_RESULT_READ, meta);
  const facilityIds = authorizedFacilityIds(user);
  const result = await findLaboratoryResultByIdInFacilities(resultId, facilityIds);
  if (!result) {
    throw new LaboratoryResultServiceError(
      "Laboratory result not found.",
      404,
      "NOT_FOUND",
    );
  }
  await requirePermissionInFacility(
    user,
    PERMISSIONS.LAB_RESULT_READ,
    result.encounter.facilityId,
    meta,
  );

  await recordAuditEvent({
    actorUserId: user.id,
    action: "laboratory_result.view",
    entityType: "LaboratoryResult",
    entityId: result.id,
    outcome: "SUCCESS",
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    metadata: {
      patientId: result.patientId,
      encounterId: result.encounterId,
      facilityId: result.encounter.facilityId,
    },
  });

  return toDto(result);
}

export async function createLaboratoryResultForEncounter(
  user: AuthenticatedUser,
  encounterId: string,
  input: CreateLaboratoryResultInput,
  meta: AuthzMeta = {},
) {
  const encounter = await assertEncounterWritable(user, encounterId, meta);
  assertPatientMatchesParent(encounter.patientId, encounter.patientId, "LaboratoryResult");

  const facilityId = input.facilityId ?? encounter.facilityId;
  assertFacilityInScope(user, facilityId);

  const result = await createLaboratoryResultRecord({
    encounterId: encounter.id,
    patientId: encounter.patientId,
    facilityId,
    testName: input.testName,
    testCode: input.testCode ?? null,
    numericValue: input.numericValue ?? null,
    textualValue: input.textualValue ?? null,
    unit: input.unit ?? null,
    referenceRange: input.referenceRange ?? null,
    abnormalFlag: input.abnormalFlag,
    resultedAt: new Date(input.resultedAt),
    notes: input.notes ?? null,
    recordedById: user.id,
  });

  await recordAuditEvent({
    actorUserId: user.id,
    action: "laboratory_result.create",
    entityType: "LaboratoryResult",
    entityId: result.id,
    outcome: "SUCCESS",
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    metadata: {
      patientId: result.patientId,
      encounterId: result.encounterId,
      facilityId,
      testName: result.testName,
    },
  });

  return toDto(result);
}
