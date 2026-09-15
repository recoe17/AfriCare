import { PERMISSIONS } from "@/lib/auth/constants";
import type {
  CreateVitalSignInput,
  ListVitalsQuery,
} from "@/lib/validation/vital-sign";
import { clinicalWarnings } from "@/lib/validation/vital-sign";
import { calculateBmi } from "@/lib/vitals/bmi";
import type { AuthenticatedUser } from "@/server/domain/auth-context";
import { assertPatientMatchesParent } from "@/server/domain/schema-invariants";
import { authorizedFacilityIds } from "@/server/domain/patient-errors";
import { VitalSignServiceError } from "@/server/domain/vital-sign-errors";
import { findPatientByIdInFacilities } from "@/server/repositories/patient.repository";
import {
  createVitalSignRecord,
  findEncounterForVitalCreate,
  findVitalSignByIdInFacilities,
  findVitalsForPatientPaged,
} from "@/server/repositories/vital-sign.repository";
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
  vital: NonNullable<Awaited<ReturnType<typeof findVitalSignByIdInFacilities>>>,
) {
  return {
    id: vital.id,
    patientId: vital.patientId,
    encounterId: vital.encounterId,
    recordedAt: vital.recordedAt.toISOString(),
    systolicBp: vital.systolicBp,
    diastolicBp: vital.diastolicBp,
    heartRate: vital.heartRate,
    respiratoryRate: vital.respiratoryRate,
    temperatureC: decimalToNumber(vital.temperatureC),
    oxygenSaturation: decimalToNumber(vital.oxygenSaturation),
    heightCm: decimalToNumber(vital.heightCm),
    weightKg: decimalToNumber(vital.weightKg),
    bmi: decimalToNumber(vital.bmi),
    createdAt: vital.createdAt.toISOString(),
    recordedBy: vital.recordedBy,
    encounter: {
      id: vital.encounter.id,
      facilityId: vital.encounter.facilityId,
      status: vital.encounter.status,
      encounterAt: vital.encounter.encounterAt.toISOString(),
      facility: vital.encounter.facility,
    },
  };
}

async function resolveAccessiblePatient(
  user: AuthenticatedUser,
  patientId: string,
) {
  const facilityIds = authorizedFacilityIds(user);
  const patient = await findPatientByIdInFacilities(patientId, facilityIds);
  if (!patient) {
    throw new VitalSignServiceError("Patient not found.", 404, "NOT_FOUND");
  }
  return patient;
}

export async function listPatientVitals(
  user: AuthenticatedUser,
  patientId: string,
  query: ListVitalsQuery,
  meta: AuthzMeta = {},
) {
  await requirePermission(user, PERMISSIONS.VITAL_READ, meta);
  const patient = await resolveAccessiblePatient(user, patientId);
  await requirePermissionInFacility(
    user,
    PERMISSIONS.VITAL_READ,
    patient.registeredFacilityId,
    meta,
  );

  const facilityIds = authorizedFacilityIds(user);
  const skip = (query.page - 1) * query.pageSize;
  const { total, items } = await findVitalsForPatientPaged({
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

export async function getVitalSignById(
  user: AuthenticatedUser,
  vitalId: string,
  meta: AuthzMeta = {},
) {
  await requirePermission(user, PERMISSIONS.VITAL_READ, meta);
  const facilityIds = authorizedFacilityIds(user);
  const vital = await findVitalSignByIdInFacilities(vitalId, facilityIds);
  if (!vital) {
    throw new VitalSignServiceError("Vital sign observation not found.", 404, "NOT_FOUND");
  }

  await requirePermissionInFacility(
    user,
    PERMISSIONS.VITAL_READ,
    vital.encounter.facilityId,
    meta,
  );

  await recordAuditEvent({
    actorUserId: user.id,
    action: "vital.view",
    entityType: "VitalSign",
    entityId: vital.id,
    outcome: "SUCCESS",
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    metadata: {
      patientId: vital.patientId,
      encounterId: vital.encounterId,
      facilityId: vital.encounter.facilityId,
    },
  });

  return toDto(vital);
}

export async function createVitalSign(
  user: AuthenticatedUser,
  patientId: string,
  input: CreateVitalSignInput,
  meta: AuthzMeta = {},
) {
  const facilityIds = authorizedFacilityIds(user);
  const encounter = await findEncounterForVitalCreate(input.encounterId, facilityIds);
  if (!encounter) {
    throw new VitalSignServiceError("Encounter not found.", 404, "ENCOUNTER_NOT_FOUND");
  }

  await requirePermissionInFacility(
    user,
    PERMISSIONS.VITAL_CREATE,
    encounter.facilityId,
    meta,
  );

  if (encounter.patientId !== patientId) {
    throw new VitalSignServiceError(
      "Encounter does not belong to this patient.",
      400,
      "ENCOUNTER_PATIENT_MISMATCH",
    );
  }

  assertPatientMatchesParent(patientId, encounter.patientId, "VitalSign");

  if (!encounter.patient.isActive || encounter.patient.deletedAt) {
    throw new VitalSignServiceError(
      "Cannot record vital signs for an inactive patient.",
      400,
      "PATIENT_INACTIVE",
    );
  }

  if (encounter.status === "CANCELLED") {
    throw new VitalSignServiceError(
      "Cannot record vital signs on a cancelled encounter.",
      409,
      "ENCOUNTER_CANCELLED",
    );
  }

  // Also verify patient is accessible via registered facility (redundant but explicit).
  await resolveAccessiblePatient(user, patientId);

  const heightCm = input.heightCm ?? null;
  const weightKg = input.weightKg ?? null;
  const bmi = calculateBmi(heightCm, weightKg);

  const vital = await createVitalSignRecord({
    encounterId: encounter.id,
    patientId: encounter.patientId,
    recordedAt: input.recordedAt ? new Date(input.recordedAt) : new Date(),
    systolicBp: input.systolicBp ?? null,
    diastolicBp: input.diastolicBp ?? null,
    heartRate: input.heartRate ?? null,
    respiratoryRate: input.respiratoryRate ?? null,
    temperatureC: input.temperatureC ?? null,
    oxygenSaturation: input.oxygenSaturation ?? null,
    heightCm,
    weightKg,
    bmi,
    recordedById: user.id,
  });

  await recordAuditEvent({
    actorUserId: user.id,
    action: "vital.create",
    entityType: "VitalSign",
    entityId: vital.id,
    outcome: "SUCCESS",
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    metadata: {
      patientId: vital.patientId,
      encounterId: vital.encounterId,
      facilityId: encounter.facilityId,
      bmi,
    },
  });

  const warnings = clinicalWarnings({
    systolicBp: input.systolicBp,
    diastolicBp: input.diastolicBp,
    heartRate: input.heartRate,
    respiratoryRate: input.respiratoryRate,
    temperatureC: input.temperatureC,
    oxygenSaturation: input.oxygenSaturation,
    heightCm: input.heightCm,
    weightKg: input.weightKg,
  });

  return { vital: toDto(vital), warnings };
}

export async function createVitalSignForEncounter(
  user: AuthenticatedUser,
  encounterId: string,
  input: Omit<CreateVitalSignInput, "encounterId">,
  meta: AuthzMeta = {},
) {
  const facilityIds = authorizedFacilityIds(user);
  const encounter = await findEncounterForVitalCreate(encounterId, facilityIds);
  if (!encounter) {
    throw new VitalSignServiceError("Encounter not found.", 404, "ENCOUNTER_NOT_FOUND");
  }

  return createVitalSign(
    user,
    encounter.patientId,
    { ...input, encounterId },
    meta,
  );
}

export async function listEncounterVitals(
  user: AuthenticatedUser,
  encounterId: string,
  query: ListVitalsQuery,
  meta: AuthzMeta = {},
) {
  const facilityIds = authorizedFacilityIds(user);
  const encounter = await findEncounterForVitalCreate(encounterId, facilityIds);
  if (!encounter) {
    throw new VitalSignServiceError("Encounter not found.", 404, "ENCOUNTER_NOT_FOUND");
  }

  return listPatientVitals(
    user,
    encounter.patientId,
    { ...query, encounterId },
    meta,
  );
}
