import { EncounterStatus } from "@prisma/client";

import { PERMISSIONS } from "@/lib/auth/constants";
import type {
  CreateEncounterInput,
  ListEncountersQuery,
  UpdateEncounterInput,
} from "@/lib/validation/encounter";
import type { AuthenticatedUser } from "@/server/domain/auth-context";
import { EncounterServiceError } from "@/server/domain/encounter-errors";
import {
  assertFacilityInScope,
  authorizedFacilityIds,
} from "@/server/domain/patient-errors";
import {
  createEncounterRecord,
  findEncounterByIdInFacilities,
  findEncountersForPatientPaged,
  setEncounterStatus,
  updateEncounterRecord,
} from "@/server/repositories/encounter.repository";
import { findPatientByIdInFacilities } from "@/server/repositories/patient.repository";
import { recordAuditEvent } from "@/server/services/audit.service";
import {
  requirePermission,
  requirePermissionInFacility,
  type AuthzMeta,
} from "@/server/services/authorization.service";

const OPEN_STATUSES: EncounterStatus[] = [
  EncounterStatus.SCHEDULED,
  EncounterStatus.IN_PROGRESS,
];

function isOpenStatus(status: EncounterStatus): boolean {
  return OPEN_STATUSES.includes(status);
}

function toDto(
  encounter: NonNullable<Awaited<ReturnType<typeof findEncounterByIdInFacilities>>>,
) {
  return {
    id: encounter.id,
    patientId: encounter.patientId,
    facilityId: encounter.facilityId,
    attendingUserId: encounter.attendingUserId,
    encounterType: encounter.encounterType,
    encounterAt: encounter.encounterAt.toISOString(),
    chiefComplaint: encounter.chiefComplaint,
    clinicalNotes: encounter.clinicalNotes,
    status: encounter.status,
    createdAt: encounter.createdAt.toISOString(),
    updatedAt: encounter.updatedAt.toISOString(),
    facility: encounter.facility,
    attendingUser: encounter.attendingUser,
    createdBy: encounter.createdBy,
    patient: {
      id: encounter.patient.id,
      firstName: encounter.patient.firstName,
      middleName: encounter.patient.middleName,
      surname: encounter.patient.surname,
      dateOfBirth: encounter.patient.dateOfBirth.toISOString().slice(0, 10),
      sex: encounter.patient.sex,
      registeredFacilityId: encounter.patient.registeredFacilityId,
      isActive: encounter.patient.isActive,
    },
  };
}

function toListItem(
  encounter: Awaited<ReturnType<typeof findEncountersForPatientPaged>>["items"][number],
) {
  return {
    id: encounter.id,
    patientId: encounter.patientId,
    facilityId: encounter.facilityId,
    encounterType: encounter.encounterType,
    encounterAt: encounter.encounterAt.toISOString(),
    chiefComplaint: encounter.chiefComplaint,
    status: encounter.status,
    facility: encounter.facility,
    attendingUser: encounter.attendingUser,
    createdAt: encounter.createdAt.toISOString(),
  };
}

async function resolveAccessiblePatient(
  user: AuthenticatedUser,
  patientId: string,
) {
  const facilityIds = authorizedFacilityIds(user);
  const patient = await findPatientByIdInFacilities(patientId, facilityIds);
  if (!patient) {
    throw new EncounterServiceError("Patient not found.", 404, "NOT_FOUND");
  }
  return patient;
}

async function resolveAccessibleEncounter(
  user: AuthenticatedUser,
  encounterId: string,
) {
  const facilityIds = authorizedFacilityIds(user);
  const encounter = await findEncounterByIdInFacilities(encounterId, facilityIds);
  if (!encounter) {
    throw new EncounterServiceError("Encounter not found.", 404, "NOT_FOUND");
  }
  return encounter;
}

export async function listPatientEncounters(
  user: AuthenticatedUser,
  patientId: string,
  query: ListEncountersQuery,
  meta: AuthzMeta = {},
) {
  await requirePermission(user, PERMISSIONS.ENCOUNTER_READ, meta);
  const patient = await resolveAccessiblePatient(user, patientId);
  await requirePermissionInFacility(
    user,
    PERMISSIONS.ENCOUNTER_READ,
    patient.registeredFacilityId,
    meta,
  );

  const facilityIds = authorizedFacilityIds(user);
  const skip = (query.page - 1) * query.pageSize;
  const { total, items } = await findEncountersForPatientPaged({
    patientId,
    facilityIds,
    status: query.status,
    skip,
    take: query.pageSize,
  });

  return {
    items: items.map(toListItem),
    page: query.page,
    pageSize: query.pageSize,
    total,
    totalPages: Math.max(1, Math.ceil(total / query.pageSize) || 1),
  };
}

export async function getEncounterById(
  user: AuthenticatedUser,
  encounterId: string,
  meta: AuthzMeta = {},
) {
  await requirePermission(user, PERMISSIONS.ENCOUNTER_READ, meta);
  const encounter = await resolveAccessibleEncounter(user, encounterId);
  await requirePermissionInFacility(
    user,
    PERMISSIONS.ENCOUNTER_READ,
    encounter.facilityId,
    meta,
  );

  await recordAuditEvent({
    actorUserId: user.id,
    action: "encounter.view",
    entityType: "Encounter",
    entityId: encounter.id,
    outcome: "SUCCESS",
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    metadata: { facilityId: encounter.facilityId, patientId: encounter.patientId },
  });

  return toDto(encounter);
}

export async function createEncounter(
  user: AuthenticatedUser,
  patientId: string,
  input: CreateEncounterInput,
  meta: AuthzMeta = {},
) {
  assertFacilityInScope(user, input.facilityId);
  await requirePermissionInFacility(
    user,
    PERMISSIONS.ENCOUNTER_CREATE,
    input.facilityId,
    meta,
  );

  const patient = await resolveAccessiblePatient(user, patientId);
  if (!patient.isActive || patient.deletedAt) {
    throw new EncounterServiceError(
      "Cannot create an encounter for an inactive patient.",
      400,
      "PATIENT_INACTIVE",
    );
  }

  const attendingUserId = input.attendingUserId ?? user.id;
  if (attendingUserId !== user.id) {
    // Attending clinician must be within the caller's authorised facilities.
    // We do not allow assigning users outside the caller's facility scope.
    assertFacilityInScope(user, input.facilityId);
  }

  const encounter = await createEncounterRecord({
    patientId: patient.id,
    facilityId: input.facilityId,
    attendingUserId,
    encounterType: input.encounterType,
    encounterAt: new Date(input.encounterAt),
    chiefComplaint: input.chiefComplaint ?? null,
    clinicalNotes: input.clinicalNotes ?? null,
    status: input.status,
    createdById: user.id,
  });

  await recordAuditEvent({
    actorUserId: user.id,
    action: "encounter.create",
    entityType: "Encounter",
    entityId: encounter.id,
    outcome: "SUCCESS",
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    metadata: {
      facilityId: encounter.facilityId,
      patientId: encounter.patientId,
      encounterType: encounter.encounterType,
      status: encounter.status,
    },
  });

  return toDto(encounter);
}

export async function updateEncounter(
  user: AuthenticatedUser,
  encounterId: string,
  input: UpdateEncounterInput,
  meta: AuthzMeta = {},
) {
  const existing = await resolveAccessibleEncounter(user, encounterId);
  await requirePermissionInFacility(
    user,
    PERMISSIONS.ENCOUNTER_UPDATE,
    existing.facilityId,
    meta,
  );

  if (!isOpenStatus(existing.status)) {
    throw new EncounterServiceError(
      "Completed or cancelled encounters cannot be modified.",
      409,
      "ENCOUNTER_LOCKED",
    );
  }

  if (input.status === EncounterStatus.CANCELLED) {
    // Cancellation via PATCH is allowed for open encounters.
  } else if (input.status !== undefined && !isOpenStatus(input.status)) {
    throw new EncounterServiceError(
      "Use the complete action to mark an encounter as completed.",
      400,
      "INVALID_STATUS_TRANSITION",
    );
  }

  const updated = await updateEncounterRecord(encounterId, {
    ...(input.encounterType !== undefined ? { encounterType: input.encounterType } : {}),
    ...(input.encounterAt !== undefined ? { encounterAt: new Date(input.encounterAt) } : {}),
    ...(input.chiefComplaint !== undefined ? { chiefComplaint: input.chiefComplaint } : {}),
    ...(input.clinicalNotes !== undefined ? { clinicalNotes: input.clinicalNotes } : {}),
    ...(input.attendingUserId !== undefined ? { attendingUserId: input.attendingUserId } : {}),
    ...(input.status !== undefined ? { status: input.status } : {}),
  });

  await recordAuditEvent({
    actorUserId: user.id,
    action: "encounter.update",
    entityType: "Encounter",
    entityId: updated.id,
    outcome: "SUCCESS",
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    metadata: { facilityId: updated.facilityId, patientId: updated.patientId },
  });

  return toDto(updated);
}

export async function completeEncounter(
  user: AuthenticatedUser,
  encounterId: string,
  meta: AuthzMeta = {},
) {
  const existing = await resolveAccessibleEncounter(user, encounterId);
  await requirePermissionInFacility(
    user,
    PERMISSIONS.ENCOUNTER_UPDATE,
    existing.facilityId,
    meta,
  );

  if (existing.status === EncounterStatus.COMPLETED) {
    return toDto(existing);
  }
  if (existing.status === EncounterStatus.CANCELLED) {
    throw new EncounterServiceError(
      "A cancelled encounter cannot be completed.",
      409,
      "INVALID_STATUS_TRANSITION",
    );
  }
  if (!isOpenStatus(existing.status)) {
    throw new EncounterServiceError(
      "Encounter cannot be completed from its current status.",
      409,
      "INVALID_STATUS_TRANSITION",
    );
  }

  const updated = await setEncounterStatus(encounterId, EncounterStatus.COMPLETED);

  await recordAuditEvent({
    actorUserId: user.id,
    action: "encounter.complete",
    entityType: "Encounter",
    entityId: updated.id,
    outcome: "SUCCESS",
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    metadata: { facilityId: updated.facilityId, patientId: updated.patientId },
  });

  return toDto(updated);
}

export async function cancelEncounter(
  user: AuthenticatedUser,
  encounterId: string,
  meta: AuthzMeta = {},
) {
  const existing = await resolveAccessibleEncounter(user, encounterId);
  await requirePermissionInFacility(
    user,
    PERMISSIONS.ENCOUNTER_UPDATE,
    existing.facilityId,
    meta,
  );

  if (existing.status === EncounterStatus.CANCELLED) {
    return toDto(existing);
  }
  if (existing.status === EncounterStatus.COMPLETED) {
    throw new EncounterServiceError(
      "A completed encounter cannot be cancelled.",
      409,
      "INVALID_STATUS_TRANSITION",
    );
  }

  const updated = await setEncounterStatus(encounterId, EncounterStatus.CANCELLED);

  await recordAuditEvent({
    actorUserId: user.id,
    action: "encounter.cancel",
    entityType: "Encounter",
    entityId: updated.id,
    outcome: "SUCCESS",
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    metadata: { facilityId: updated.facilityId, patientId: updated.patientId },
  });

  return toDto(updated);
}
