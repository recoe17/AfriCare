import { MedicationStatus } from "@prisma/client";

import { PERMISSIONS } from "@/lib/auth/constants";
import type {
  CreateMedicationInput,
  ListMedicationsQuery,
  UpdateMedicationStatusInput,
} from "@/lib/validation/medication";
import type { AuthenticatedUser } from "@/server/domain/auth-context";
import { MedicationServiceError } from "@/server/domain/medication-errors";
import { authorizedFacilityIds } from "@/server/domain/patient-errors";
import { assertPatientMatchesParent } from "@/server/domain/schema-invariants";
import { findEncounterForClinicalChild } from "@/server/repositories/encounter.repository";
import {
  createMedicationRecord,
  findMedicationByIdInFacilities,
  findMedicationsForPatientPaged,
  updateMedicationStatusRecord,
} from "@/server/repositories/medication.repository";
import { findPatientByIdInFacilities } from "@/server/repositories/patient.repository";
import { recordAuditEvent } from "@/server/services/audit.service";
import {
  requirePermission,
  requirePermissionInFacility,
  type AuthzMeta,
} from "@/server/services/authorization.service";

function toDto(
  medication: NonNullable<Awaited<ReturnType<typeof findMedicationByIdInFacilities>>>,
) {
  return {
    id: medication.id,
    patientId: medication.patientId,
    encounterId: medication.encounterId,
    medicationName: medication.medicationName,
    dosage: medication.dosage,
    frequency: medication.frequency,
    route: medication.route,
    durationText: medication.durationText,
    startDate: medication.startDate?.toISOString().slice(0, 10) ?? null,
    endDate: medication.endDate?.toISOString().slice(0, 10) ?? null,
    status: medication.status,
    notes: medication.notes,
    createdAt: medication.createdAt.toISOString(),
    updatedAt: medication.updatedAt.toISOString(),
    prescribedBy: medication.prescribedBy,
    encounter: {
      id: medication.encounter.id,
      facilityId: medication.encounter.facilityId,
      status: medication.encounter.status,
      encounterAt: medication.encounter.encounterAt.toISOString(),
      facility: medication.encounter.facility,
    },
  };
}

async function resolveAccessiblePatient(user: AuthenticatedUser, patientId: string) {
  const facilityIds = authorizedFacilityIds(user);
  const patient = await findPatientByIdInFacilities(patientId, facilityIds);
  if (!patient) {
    throw new MedicationServiceError("Patient not found.", 404, "NOT_FOUND");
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
    throw new MedicationServiceError("Encounter not found.", 404, "ENCOUNTER_NOT_FOUND");
  }
  await requirePermissionInFacility(
    user,
    PERMISSIONS.MEDICATION_CREATE,
    encounter.facilityId,
    meta,
  );
  if (!encounter.patient.isActive || encounter.patient.deletedAt) {
    throw new MedicationServiceError(
      "Cannot record a medication for an inactive patient.",
      400,
      "PATIENT_INACTIVE",
    );
  }
  if (encounter.status === "CANCELLED") {
    throw new MedicationServiceError(
      "Cannot record a medication on a cancelled encounter.",
      409,
      "ENCOUNTER_CANCELLED",
    );
  }
  return encounter;
}

export async function listPatientMedications(
  user: AuthenticatedUser,
  patientId: string,
  query: ListMedicationsQuery,
  meta: AuthzMeta = {},
) {
  await requirePermission(user, PERMISSIONS.MEDICATION_READ, meta);
  const patient = await resolveAccessiblePatient(user, patientId);
  await requirePermissionInFacility(
    user,
    PERMISSIONS.MEDICATION_READ,
    patient.registeredFacilityId,
    meta,
  );

  const facilityIds = authorizedFacilityIds(user);
  const skip = (query.page - 1) * query.pageSize;
  const { total, items } = await findMedicationsForPatientPaged({
    patientId,
    facilityIds,
    encounterId: query.encounterId,
    status: query.status,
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

export async function listEncounterMedications(
  user: AuthenticatedUser,
  encounterId: string,
  query: ListMedicationsQuery,
  meta: AuthzMeta = {},
) {
  const facilityIds = authorizedFacilityIds(user);
  const encounter = await findEncounterForClinicalChild(encounterId, facilityIds);
  if (!encounter) {
    throw new MedicationServiceError("Encounter not found.", 404, "ENCOUNTER_NOT_FOUND");
  }
  return listPatientMedications(
    user,
    encounter.patientId,
    { ...query, encounterId },
    meta,
  );
}

export async function getMedicationById(
  user: AuthenticatedUser,
  medicationId: string,
  meta: AuthzMeta = {},
) {
  await requirePermission(user, PERMISSIONS.MEDICATION_READ, meta);
  const facilityIds = authorizedFacilityIds(user);
  const medication = await findMedicationByIdInFacilities(medicationId, facilityIds);
  if (!medication) {
    throw new MedicationServiceError("Medication not found.", 404, "NOT_FOUND");
  }
  await requirePermissionInFacility(
    user,
    PERMISSIONS.MEDICATION_READ,
    medication.encounter.facilityId,
    meta,
  );

  await recordAuditEvent({
    actorUserId: user.id,
    action: "medication.view",
    entityType: "Medication",
    entityId: medication.id,
    outcome: "SUCCESS",
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    metadata: {
      patientId: medication.patientId,
      encounterId: medication.encounterId,
      facilityId: medication.encounter.facilityId,
    },
  });

  return toDto(medication);
}

export async function createMedicationForEncounter(
  user: AuthenticatedUser,
  encounterId: string,
  input: CreateMedicationInput,
  meta: AuthzMeta = {},
) {
  const encounter = await assertEncounterWritable(user, encounterId, meta);
  assertPatientMatchesParent(encounter.patientId, encounter.patientId, "Medication");

  const medication = await createMedicationRecord({
    encounterId: encounter.id,
    patientId: encounter.patientId,
    medicationName: input.medicationName,
    dosage: input.dosage ?? null,
    frequency: input.frequency ?? null,
    route: input.route ?? null,
    durationText: input.durationText ?? null,
    startDate: input.startDate ? new Date(`${input.startDate}T00:00:00.000Z`) : null,
    endDate: input.endDate ? new Date(`${input.endDate}T00:00:00.000Z`) : null,
    status: input.status,
    notes: input.notes ?? null,
    prescribedById: user.id,
  });

  await recordAuditEvent({
    actorUserId: user.id,
    action: "medication.create",
    entityType: "Medication",
    entityId: medication.id,
    outcome: "SUCCESS",
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    metadata: {
      patientId: medication.patientId,
      encounterId: medication.encounterId,
      facilityId: encounter.facilityId,
      status: medication.status,
    },
  });

  return toDto(medication);
}

/** Status-only transition. Does not rewrite historical dosage/name fields. */
export async function updateMedicationStatus(
  user: AuthenticatedUser,
  medicationId: string,
  input: UpdateMedicationStatusInput,
  meta: AuthzMeta = {},
) {
  const facilityIds = authorizedFacilityIds(user);
  const existing = await findMedicationByIdInFacilities(medicationId, facilityIds);
  if (!existing) {
    throw new MedicationServiceError("Medication not found.", 404, "NOT_FOUND");
  }
  await requirePermissionInFacility(
    user,
    PERMISSIONS.MEDICATION_CREATE,
    existing.encounter.facilityId,
    meta,
  );

  if (existing.encounter.status === "CANCELLED") {
    throw new MedicationServiceError(
      "Cannot change medication status for a cancelled encounter.",
      409,
      "ENCOUNTER_CANCELLED",
    );
  }

  if (existing.status === input.status) {
    return toDto(existing);
  }

  // Terminal statuses cannot be reactivated via this endpoint.
  const terminal: MedicationStatus[] = [
    MedicationStatus.COMPLETED,
    MedicationStatus.STOPPED,
    MedicationStatus.CANCELLED,
  ];
  if (terminal.includes(existing.status) && input.status === MedicationStatus.ACTIVE) {
    throw new MedicationServiceError(
      "A completed, stopped, or cancelled medication cannot be reactivated.",
      409,
      "INVALID_STATUS_TRANSITION",
    );
  }

  const updated = await updateMedicationStatusRecord(medicationId, input.status);

  await recordAuditEvent({
    actorUserId: user.id,
    action: "medication.status_update",
    entityType: "Medication",
    entityId: updated.id,
    outcome: "SUCCESS",
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    metadata: {
      from: existing.status,
      to: updated.status,
      patientId: updated.patientId,
      encounterId: updated.encounterId,
      facilityId: updated.encounter.facilityId,
    },
  });

  return toDto(updated);
}
