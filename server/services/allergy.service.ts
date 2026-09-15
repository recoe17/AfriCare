import { AllergyStatus } from "@prisma/client";

import { PERMISSIONS } from "@/lib/auth/constants";
import type {
  CreateAllergyInput,
  ListAllergiesQuery,
  UpdateAllergyInput,
} from "@/lib/validation/allergy";
import type { AuthenticatedUser } from "@/server/domain/auth-context";
import { AllergyServiceError } from "@/server/domain/allergy-errors";
import { authorizedFacilityIds } from "@/server/domain/patient-errors";
import {
  createAllergyRecord,
  findAllergiesForPatientPaged,
  findAllergyByIdInFacilities,
  updateAllergyRecord,
} from "@/server/repositories/allergy.repository";
import { findPatientByIdInFacilities } from "@/server/repositories/patient.repository";
import { recordAuditEvent } from "@/server/services/audit.service";
import {
  requirePermission,
  requirePermissionInFacility,
  type AuthzMeta,
} from "@/server/services/authorization.service";

function toDto(
  allergy: NonNullable<Awaited<ReturnType<typeof findAllergyByIdInFacilities>>>,
) {
  return {
    id: allergy.id,
    patientId: allergy.patientId,
    allergen: allergy.allergen,
    reaction: allergy.reaction,
    severity: allergy.severity,
    status: allergy.status,
    recordedAt: allergy.recordedAt.toISOString(),
    notes: allergy.notes,
    createdAt: allergy.createdAt.toISOString(),
    updatedAt: allergy.updatedAt.toISOString(),
    recordedBy: allergy.recordedBy,
  };
}

async function resolveAccessiblePatient(user: AuthenticatedUser, patientId: string) {
  const facilityIds = authorizedFacilityIds(user);
  const patient = await findPatientByIdInFacilities(patientId, facilityIds);
  if (!patient) {
    throw new AllergyServiceError("Patient not found.", 404, "NOT_FOUND");
  }
  return patient;
}

export async function listPatientAllergies(
  user: AuthenticatedUser,
  patientId: string,
  query: ListAllergiesQuery,
  meta: AuthzMeta = {},
) {
  await requirePermission(user, PERMISSIONS.ALLERGY_READ, meta);
  const patient = await resolveAccessiblePatient(user, patientId);
  await requirePermissionInFacility(
    user,
    PERMISSIONS.ALLERGY_READ,
    patient.registeredFacilityId,
    meta,
  );

  const facilityIds = authorizedFacilityIds(user);
  const skip = (query.page - 1) * query.pageSize;
  const { total, items } = await findAllergiesForPatientPaged({
    patientId,
    facilityIds,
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

export async function getAllergyById(
  user: AuthenticatedUser,
  allergyId: string,
  meta: AuthzMeta = {},
) {
  await requirePermission(user, PERMISSIONS.ALLERGY_READ, meta);
  const facilityIds = authorizedFacilityIds(user);
  const allergy = await findAllergyByIdInFacilities(allergyId, facilityIds);
  if (!allergy) {
    throw new AllergyServiceError("Allergy not found.", 404, "NOT_FOUND");
  }
  await requirePermissionInFacility(
    user,
    PERMISSIONS.ALLERGY_READ,
    allergy.patient.registeredFacilityId,
    meta,
  );

  await recordAuditEvent({
    actorUserId: user.id,
    action: "allergy.view",
    entityType: "PatientAllergy",
    entityId: allergy.id,
    outcome: "SUCCESS",
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    metadata: { patientId: allergy.patientId },
  });

  return toDto(allergy);
}

export async function createAllergy(
  user: AuthenticatedUser,
  patientId: string,
  input: CreateAllergyInput,
  meta: AuthzMeta = {},
) {
  const patient = await resolveAccessiblePatient(user, patientId);
  await requirePermissionInFacility(
    user,
    PERMISSIONS.ALLERGY_CREATE,
    patient.registeredFacilityId,
    meta,
  );

  if (!patient.isActive || patient.deletedAt) {
    throw new AllergyServiceError(
      "Cannot record an allergy for an inactive patient.",
      400,
      "PATIENT_INACTIVE",
    );
  }

  const allergy = await createAllergyRecord({
    patientId: patient.id,
    allergen: input.allergen,
    reaction: input.reaction ?? null,
    severity: input.severity,
    status: input.status,
    recordedAt: input.recordedAt ? new Date(input.recordedAt) : new Date(),
    notes: input.notes ?? null,
    recordedById: user.id,
  });

  await recordAuditEvent({
    actorUserId: user.id,
    action: "allergy.create",
    entityType: "PatientAllergy",
    entityId: allergy.id,
    outcome: "SUCCESS",
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    metadata: {
      patientId: allergy.patientId,
      severity: allergy.severity,
      status: allergy.status,
    },
  });

  return toDto(allergy);
}

export async function updateAllergy(
  user: AuthenticatedUser,
  allergyId: string,
  input: UpdateAllergyInput,
  meta: AuthzMeta = {},
) {
  const facilityIds = authorizedFacilityIds(user);
  const existing = await findAllergyByIdInFacilities(allergyId, facilityIds);
  if (!existing) {
    throw new AllergyServiceError("Allergy not found.", 404, "NOT_FOUND");
  }
  await requirePermissionInFacility(
    user,
    PERMISSIONS.ALLERGY_UPDATE,
    existing.patient.registeredFacilityId,
    meta,
  );

  if (
    existing.status === AllergyStatus.ENTERED_IN_ERROR &&
    input.status !== undefined &&
    input.status !== AllergyStatus.ENTERED_IN_ERROR
  ) {
    throw new AllergyServiceError(
      "An allergy marked entered in error cannot be restored.",
      409,
      "INVALID_STATUS_TRANSITION",
    );
  }

  const updated = await updateAllergyRecord(allergyId, {
    ...(input.reaction !== undefined ? { reaction: input.reaction } : {}),
    ...(input.severity !== undefined ? { severity: input.severity } : {}),
    ...(input.status !== undefined ? { status: input.status } : {}),
    ...(input.notes !== undefined ? { notes: input.notes } : {}),
  });

  await recordAuditEvent({
    actorUserId: user.id,
    action: "allergy.update",
    entityType: "PatientAllergy",
    entityId: updated.id,
    outcome: "SUCCESS",
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    metadata: {
      patientId: updated.patientId,
      status: updated.status,
      severity: updated.severity,
    },
  });

  return toDto(updated);
}
