import { PERMISSIONS } from "@/lib/auth/constants";
import type {
  CreateDiagnosisInput,
  ListDiagnosesQuery,
} from "@/lib/validation/diagnosis";
import type { AuthenticatedUser } from "@/server/domain/auth-context";
import { DiagnosisServiceError } from "@/server/domain/diagnosis-errors";
import { authorizedFacilityIds } from "@/server/domain/patient-errors";
import { assertPatientMatchesParent } from "@/server/domain/schema-invariants";
import { findEncounterForClinicalChild } from "@/server/repositories/encounter.repository";
import {
  createDiagnosisRecord,
  findDiagnosesForPatientPaged,
  findDiagnosisByIdInFacilities,
} from "@/server/repositories/diagnosis.repository";
import { findPatientByIdInFacilities } from "@/server/repositories/patient.repository";
import { recordAuditEvent } from "@/server/services/audit.service";
import {
  requirePermission,
  requirePermissionInFacility,
  type AuthzMeta,
} from "@/server/services/authorization.service";

function toDto(
  diagnosis: NonNullable<Awaited<ReturnType<typeof findDiagnosisByIdInFacilities>>>,
) {
  return {
    id: diagnosis.id,
    patientId: diagnosis.patientId,
    encounterId: diagnosis.encounterId,
    diagnosisName: diagnosis.diagnosisName,
    diagnosisCode: diagnosis.diagnosisCode,
    diagnosisType: diagnosis.diagnosisType,
    diagnosedAt: diagnosis.diagnosedAt.toISOString().slice(0, 10),
    notes: diagnosis.notes,
    createdAt: diagnosis.createdAt.toISOString(),
    updatedAt: diagnosis.updatedAt.toISOString(),
    recordedBy: diagnosis.recordedBy,
    encounter: {
      id: diagnosis.encounter.id,
      facilityId: diagnosis.encounter.facilityId,
      status: diagnosis.encounter.status,
      encounterAt: diagnosis.encounter.encounterAt.toISOString(),
      facility: diagnosis.encounter.facility,
    },
  };
}

async function resolveAccessiblePatient(user: AuthenticatedUser, patientId: string) {
  const facilityIds = authorizedFacilityIds(user);
  const patient = await findPatientByIdInFacilities(patientId, facilityIds);
  if (!patient) {
    throw new DiagnosisServiceError("Patient not found.", 404, "NOT_FOUND");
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
    throw new DiagnosisServiceError("Encounter not found.", 404, "ENCOUNTER_NOT_FOUND");
  }
  await requirePermissionInFacility(
    user,
    PERMISSIONS.DIAGNOSIS_CREATE,
    encounter.facilityId,
    meta,
  );
  if (!encounter.patient.isActive || encounter.patient.deletedAt) {
    throw new DiagnosisServiceError(
      "Cannot record a diagnosis for an inactive patient.",
      400,
      "PATIENT_INACTIVE",
    );
  }
  if (encounter.status === "CANCELLED") {
    throw new DiagnosisServiceError(
      "Cannot record a diagnosis on a cancelled encounter.",
      409,
      "ENCOUNTER_CANCELLED",
    );
  }
  return encounter;
}

export async function listPatientDiagnoses(
  user: AuthenticatedUser,
  patientId: string,
  query: ListDiagnosesQuery,
  meta: AuthzMeta = {},
) {
  await requirePermission(user, PERMISSIONS.DIAGNOSIS_READ, meta);
  const patient = await resolveAccessiblePatient(user, patientId);
  await requirePermissionInFacility(
    user,
    PERMISSIONS.DIAGNOSIS_READ,
    patient.registeredFacilityId,
    meta,
  );

  const facilityIds = authorizedFacilityIds(user);
  const skip = (query.page - 1) * query.pageSize;
  const { total, items } = await findDiagnosesForPatientPaged({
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

export async function listEncounterDiagnoses(
  user: AuthenticatedUser,
  encounterId: string,
  query: ListDiagnosesQuery,
  meta: AuthzMeta = {},
) {
  const facilityIds = authorizedFacilityIds(user);
  const encounter = await findEncounterForClinicalChild(encounterId, facilityIds);
  if (!encounter) {
    throw new DiagnosisServiceError("Encounter not found.", 404, "ENCOUNTER_NOT_FOUND");
  }
  return listPatientDiagnoses(
    user,
    encounter.patientId,
    { ...query, encounterId },
    meta,
  );
}

export async function getDiagnosisById(
  user: AuthenticatedUser,
  diagnosisId: string,
  meta: AuthzMeta = {},
) {
  await requirePermission(user, PERMISSIONS.DIAGNOSIS_READ, meta);
  const facilityIds = authorizedFacilityIds(user);
  const diagnosis = await findDiagnosisByIdInFacilities(diagnosisId, facilityIds);
  if (!diagnosis) {
    throw new DiagnosisServiceError("Diagnosis not found.", 404, "NOT_FOUND");
  }
  await requirePermissionInFacility(
    user,
    PERMISSIONS.DIAGNOSIS_READ,
    diagnosis.encounter.facilityId,
    meta,
  );

  await recordAuditEvent({
    actorUserId: user.id,
    action: "diagnosis.view",
    entityType: "Diagnosis",
    entityId: diagnosis.id,
    outcome: "SUCCESS",
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    metadata: {
      patientId: diagnosis.patientId,
      encounterId: diagnosis.encounterId,
      facilityId: diagnosis.encounter.facilityId,
    },
  });

  return toDto(diagnosis);
}

export async function createDiagnosisForEncounter(
  user: AuthenticatedUser,
  encounterId: string,
  input: CreateDiagnosisInput,
  meta: AuthzMeta = {},
) {
  const encounter = await assertEncounterWritable(user, encounterId, meta);
  assertPatientMatchesParent(encounter.patientId, encounter.patientId, "Diagnosis");

  const diagnosis = await createDiagnosisRecord({
    encounterId: encounter.id,
    patientId: encounter.patientId,
    diagnosisName: input.diagnosisName,
    diagnosisCode: input.diagnosisCode ?? null,
    diagnosisType: input.diagnosisType,
    diagnosedAt: new Date(`${input.diagnosedAt}T00:00:00.000Z`),
    notes: input.notes ?? null,
    recordedById: user.id,
  });

  await recordAuditEvent({
    actorUserId: user.id,
    action: "diagnosis.create",
    entityType: "Diagnosis",
    entityId: diagnosis.id,
    outcome: "SUCCESS",
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    metadata: {
      patientId: diagnosis.patientId,
      encounterId: diagnosis.encounterId,
      facilityId: encounter.facilityId,
      diagnosisType: diagnosis.diagnosisType,
    },
  });

  return toDto(diagnosis);
}
