import { IdentifierType } from "@prisma/client";

import {
  isCompleteResearchCodedSnapshot,
  type ResearchCodedSnapshot,
} from "@/lib/risk/research-coded-snapshot";

import { PERMISSIONS } from "@/lib/auth/constants";
import { buildFacilityMrnCandidate } from "@/lib/patients/mrn";
import type {
  CreateIdentifierInput,
  CreatePatientInput,
  ListPatientsQuery,
  UpdatePatientInput,
} from "@/lib/validation/patient";
import type { AuthenticatedUser } from "@/server/domain/auth-context";
import {
  assertFacilityInScope,
  authorizedFacilityIds,
  isPrismaUniqueViolation,
  PatientServiceError,
  uniqueViolationMessage,
} from "@/server/domain/patient-errors";
import {
  addPatientIdentifier,
  createPatientWithIdentifiers,
  findPatientByIdInFacilities,
  findPatientsPaged,
  getFacilityCode,
  mrnExistsAtFacility,
  reactivatePatient,
  saveResearchCodedFeatures,
  softDeactivatePatient,
  updatePatientDemographics,
} from "@/server/repositories/patient.repository";
import { recordAuditEvent } from "@/server/services/audit.service";
import {
  requirePermission,
  requirePermissionInFacility,
  type AuthzMeta,
} from "@/server/services/authorization.service";

const MAX_MRN_ATTEMPTS = 8;

function toListItem(patient: Awaited<ReturnType<typeof findPatientsPaged>>["items"][number]) {
  const mrn =
    patient.identifiers.find((i) => i.identifierType === "FACILITY_MRN")?.identifierValue ?? null;
  return {
    id: patient.id,
    firstName: patient.firstName,
    middleName: patient.middleName,
    surname: patient.surname,
    dateOfBirth: patient.dateOfBirth.toISOString().slice(0, 10),
    sex: patient.sex,
    isActive: patient.isActive,
    facilityMrn: mrn,
    researchCodedReady: isCompleteResearchCodedSnapshot(patient.researchCodedFeatures),
    registeredFacility: patient.registeredFacility,
    createdAt: patient.createdAt.toISOString(),
  };
}

function toDetail(patient: NonNullable<Awaited<ReturnType<typeof findPatientByIdInFacilities>>>) {
  return {
    id: patient.id,
    firstName: patient.firstName,
    middleName: patient.middleName,
    surname: patient.surname,
    dateOfBirth: patient.dateOfBirth.toISOString().slice(0, 10),
    sex: patient.sex,
    phone: patient.phone,
    email: patient.email,
    addressLine: patient.addressLine,
    cityOrVillage: patient.cityOrVillage,
    emergencyContactName: patient.emergencyContactName,
    emergencyContactPhone: patient.emergencyContactPhone,
    researchCodedFeatures: patient.researchCodedFeatures,
    researchCodedReady: isCompleteResearchCodedSnapshot(patient.researchCodedFeatures),
    isActive: patient.isActive,
    deletedAt: patient.deletedAt?.toISOString() ?? null,
    createdAt: patient.createdAt.toISOString(),
    updatedAt: patient.updatedAt.toISOString(),
    registeredFacility: patient.registeredFacility,
    createdBy: patient.createdBy,
    identifiers: patient.identifiers.map((identifier) => ({
      id: identifier.id,
      identifierType: identifier.identifierType,
      identifierValue: identifier.identifierValue,
      facilityId: identifier.facilityId,
      facility: identifier.facility,
      isPrimary: identifier.isPrimary,
      issuedAt: identifier.issuedAt?.toISOString().slice(0, 10) ?? null,
      createdAt: identifier.createdAt.toISOString(),
    })),
  };
}

export async function listPatients(
  user: AuthenticatedUser,
  query: ListPatientsQuery,
  meta: AuthzMeta = {},
) {
  await requirePermission(user, PERMISSIONS.PATIENT_READ, meta);
  const facilityIds = authorizedFacilityIds(user);
  if (facilityIds.length === 0) {
    return { items: [], page: query.page, pageSize: query.pageSize, total: 0, totalPages: 0 };
  }

  if (query.facilityId) {
    assertFacilityInScope(user, query.facilityId);
  }

  const skip = (query.page - 1) * query.pageSize;
  const { total, items } = await findPatientsPaged({
    facilityIds,
    facilityId: query.facilityId,
    status: query.status,
    scoring: query.scoring,
    q: query.q,
    skip,
    take: query.pageSize,
  });

  return {
    items: items.map(toListItem),
    page: query.page,
    pageSize: query.pageSize,
    total,
    totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
  };
}

export async function getPatientById(
  user: AuthenticatedUser,
  patientId: string,
  meta: AuthzMeta = {},
) {
  await requirePermission(user, PERMISSIONS.PATIENT_READ, meta);
  const facilityIds = authorizedFacilityIds(user);
  const patient = await findPatientByIdInFacilities(patientId, facilityIds);
  if (!patient) {
    throw new PatientServiceError("Patient not found.", 404, "NOT_FOUND");
  }

  await requirePermissionInFacility(
    user,
    PERMISSIONS.PATIENT_READ,
    patient.registeredFacilityId,
    meta,
  );

  await recordAuditEvent({
    actorUserId: user.id,
    action: "patient.view",
    entityType: "Patient",
    entityId: patient.id,
    outcome: "SUCCESS",
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  return toDetail(patient);
}

async function allocateFacilityMrn(facilityId: string, facilityCode: string): Promise<string> {
  for (let attempt = 0; attempt < MAX_MRN_ATTEMPTS; attempt += 1) {
    const candidate = buildFacilityMrnCandidate(facilityCode);
    if (!(await mrnExistsAtFacility(facilityId, candidate))) {
      return candidate;
    }
  }
  throw new PatientServiceError(
    "Unable to allocate a unique medical record number. Please try again.",
    409,
    "MRN_ALLOCATION_FAILED",
  );
}

export async function registerPatient(
  user: AuthenticatedUser,
  input: CreatePatientInput,
  meta: AuthzMeta = {},
) {
  await requirePermissionInFacility(
    user,
    PERMISSIONS.PATIENT_CREATE,
    input.registeredFacilityId,
    meta,
  );

  const facilityCode = await getFacilityCode(input.registeredFacilityId);
  if (!facilityCode) {
    throw new PatientServiceError("Facility not found or inactive.", 400, "INVALID_FACILITY");
  }

  const identifiers: Array<{
    identifierType: IdentifierType;
    identifierValue: string;
    facilityId?: string | null;
    isPrimary?: boolean;
  }> = [];

  let mrnValue: string | undefined;
  if (input.generateMrn !== false) {
    mrnValue = await allocateFacilityMrn(input.registeredFacilityId, facilityCode);
  } else if (input.facilityMrn) {
    mrnValue = input.facilityMrn;
  } else {
    throw new PatientServiceError(
      "A facility medical record number is required when automatic generation is disabled.",
      400,
      "MRN_REQUIRED",
    );
  }

  identifiers.push({
    identifierType: "FACILITY_MRN",
    identifierValue: mrnValue,
    facilityId: input.registeredFacilityId,
    isPrimary: true,
  });

  if (input.nationalId) {
    identifiers.push({
      identifierType: "NATIONAL_ID",
      identifierValue: input.nationalId,
      facilityId: null,
      isPrimary: false,
    });
  }

  if (input.otherIdentifier) {
    identifiers.push({
      identifierType: "OTHER",
      identifierValue: input.otherIdentifier,
      facilityId: null,
      isPrimary: false,
    });
  }

  try {
    const patient = await createPatientWithIdentifiers({
      data: {
        registeredFacilityId: input.registeredFacilityId,
        firstName: input.firstName,
        middleName: input.middleName,
        surname: input.surname,
        dateOfBirth: new Date(`${input.dateOfBirth}T00:00:00.000Z`),
        sex: input.sex,
        phone: input.phone,
        email: input.email,
        addressLine: input.addressLine,
        cityOrVillage: input.cityOrVillage,
        emergencyContactName: input.emergencyContactName,
        emergencyContactPhone: input.emergencyContactPhone,
        createdById: user.id,
      },
      identifiers,
    });

    await recordAuditEvent({
      actorUserId: user.id,
      action: "patient.create",
      entityType: "Patient",
      entityId: patient.id,
      outcome: "SUCCESS",
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: {
        registeredFacilityId: input.registeredFacilityId,
        identifierTypes: identifiers.map((i) => i.identifierType),
      },
    });

    return toDetail(patient);
  } catch (error) {
    if (isPrismaUniqueViolation(error)) {
      throw new PatientServiceError(uniqueViolationMessage(error), 409, "CONFLICT");
    }
    throw error;
  }
}

export async function savePatientResearchCodedFeatures(
  user: AuthenticatedUser,
  patientId: string,
  snapshot: ResearchCodedSnapshot,
  meta: AuthzMeta = {},
) {
  await requirePermission(user, PERMISSIONS.RISK_ASSESSMENT_CREATE, meta);
  const facilityIds = authorizedFacilityIds(user);
  const existing = await findPatientByIdInFacilities(patientId, facilityIds);
  if (!existing) {
    throw new PatientServiceError("Patient not found.", 404, "NOT_FOUND");
  }
  await requirePermissionInFacility(
    user,
    PERMISSIONS.RISK_ASSESSMENT_CREATE,
    existing.registeredFacilityId,
    meta,
  );
  const updated = await saveResearchCodedFeatures(patientId, facilityIds, snapshot);
  if (!updated) {
    throw new PatientServiceError("Patient not found.", 404, "NOT_FOUND");
  }
  await recordAuditEvent({
    actorUserId: user.id,
    action: "patient.research_coded_features.save",
    entityType: "Patient",
    entityId: patientId,
    outcome: "SUCCESS",
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });
  return toDetail(updated);
}

export async function updatePatient(
  user: AuthenticatedUser,
  patientId: string,
  input: UpdatePatientInput,
  meta: AuthzMeta = {},
) {
  await requirePermission(user, PERMISSIONS.PATIENT_UPDATE, meta);
  const facilityIds = authorizedFacilityIds(user);
  const existing = await findPatientByIdInFacilities(patientId, facilityIds);
  if (!existing) {
    throw new PatientServiceError("Patient not found.", 404, "NOT_FOUND");
  }

  await requirePermissionInFacility(
    user,
    PERMISSIONS.PATIENT_UPDATE,
    existing.registeredFacilityId,
    meta,
  );

  const data: Parameters<typeof updatePatientDemographics>[2] = {};
  if (input.firstName !== undefined) data.firstName = input.firstName;
  if (input.surname !== undefined) data.surname = input.surname;
  if (input.sex !== undefined) data.sex = input.sex;
  if (input.dateOfBirth !== undefined) {
    data.dateOfBirth = new Date(`${input.dateOfBirth}T00:00:00.000Z`);
  }
  if (input.middleName !== undefined) data.middleName = input.middleName;
  if (input.phone !== undefined) data.phone = input.phone;
  if (input.email !== undefined) data.email = input.email;
  if (input.addressLine !== undefined) data.addressLine = input.addressLine;
  if (input.cityOrVillage !== undefined) data.cityOrVillage = input.cityOrVillage;
  if (input.emergencyContactName !== undefined) {
    data.emergencyContactName = input.emergencyContactName;
  }
  if (input.emergencyContactPhone !== undefined) {
    data.emergencyContactPhone = input.emergencyContactPhone;
  }

  const updated = await updatePatientDemographics(patientId, facilityIds, data);
  if (!updated) {
    throw new PatientServiceError("Patient not found.", 404, "NOT_FOUND");
  }

  await recordAuditEvent({
    actorUserId: user.id,
    action: "patient.update",
    entityType: "Patient",
    entityId: updated.id,
    outcome: "SUCCESS",
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    metadata: { fields: Object.keys(input) },
  });

  return toDetail(updated);
}

export async function deactivatePatient(
  user: AuthenticatedUser,
  patientId: string,
  meta: AuthzMeta = {},
) {
  await requirePermission(user, PERMISSIONS.PATIENT_UPDATE, meta);
  const facilityIds = authorizedFacilityIds(user);
  const existing = await findPatientByIdInFacilities(patientId, facilityIds);
  if (!existing) {
    throw new PatientServiceError("Patient not found.", 404, "NOT_FOUND");
  }
  await requirePermissionInFacility(
    user,
    PERMISSIONS.PATIENT_UPDATE,
    existing.registeredFacilityId,
    meta,
  );

  const updated = await softDeactivatePatient(patientId, facilityIds);
  if (!updated) {
    throw new PatientServiceError("Patient not found.", 404, "NOT_FOUND");
  }

  await recordAuditEvent({
    actorUserId: user.id,
    action: "patient.deactivate",
    entityType: "Patient",
    entityId: updated.id,
    outcome: "SUCCESS",
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  return toDetail(updated);
}

export async function reactivatePatientRecord(
  user: AuthenticatedUser,
  patientId: string,
  meta: AuthzMeta = {},
) {
  await requirePermission(user, PERMISSIONS.PATIENT_UPDATE, meta);
  const facilityIds = authorizedFacilityIds(user);
  const existing = await findPatientByIdInFacilities(patientId, facilityIds);
  if (!existing) {
    throw new PatientServiceError("Patient not found.", 404, "NOT_FOUND");
  }
  await requirePermissionInFacility(
    user,
    PERMISSIONS.PATIENT_UPDATE,
    existing.registeredFacilityId,
    meta,
  );

  const updated = await reactivatePatient(patientId, facilityIds);
  if (!updated) {
    throw new PatientServiceError("Patient not found.", 404, "NOT_FOUND");
  }

  await recordAuditEvent({
    actorUserId: user.id,
    action: "patient.reactivate",
    entityType: "Patient",
    entityId: updated.id,
    outcome: "SUCCESS",
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  return toDetail(updated);
}

export async function createPatientIdentifier(
  user: AuthenticatedUser,
  patientId: string,
  input: CreateIdentifierInput,
  meta: AuthzMeta = {},
) {
  await requirePermission(user, PERMISSIONS.PATIENT_UPDATE, meta);
  const facilityIds = authorizedFacilityIds(user);
  const patient = await findPatientByIdInFacilities(patientId, facilityIds);
  if (!patient) {
    throw new PatientServiceError("Patient not found.", 404, "NOT_FOUND");
  }
  await requirePermissionInFacility(
    user,
    PERMISSIONS.PATIENT_UPDATE,
    patient.registeredFacilityId,
    meta,
  );

  if (input.identifierType === "FACILITY_MRN") {
    const facilityId = input.facilityId ?? patient.registeredFacilityId;
    assertFacilityInScope(user, facilityId);
    try {
      const created = await addPatientIdentifier(patientId, facilityIds, {
        identifierType: "FACILITY_MRN",
        identifierValue: input.identifierValue,
        facilityId,
        isPrimary: input.isPrimary,
        issuedAt: input.issuedAt ? new Date(`${input.issuedAt}T00:00:00.000Z`) : null,
      });
      if (!created) {
        throw new PatientServiceError("Patient not found.", 404, "NOT_FOUND");
      }
      await recordAuditEvent({
        actorUserId: user.id,
        action: "patient.identifier.create",
        entityType: "PatientIdentifier",
        entityId: created.id,
        outcome: "SUCCESS",
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        metadata: { patientId, identifierType: "FACILITY_MRN" },
      });
      return created;
    } catch (error) {
      if (isPrismaUniqueViolation(error)) {
        throw new PatientServiceError(uniqueViolationMessage(error), 409, "CONFLICT");
      }
      throw error;
    }
  }

  if (input.identifierType === "NATIONAL_ID" && input.facilityId) {
    throw new PatientServiceError(
      "National ID must not be tied to a facility.",
      400,
      "INVALID_IDENTIFIER",
    );
  }

  try {
    const created = await addPatientIdentifier(patientId, facilityIds, {
      identifierType: input.identifierType,
      identifierValue: input.identifierValue,
      facilityId: null,
      isPrimary: input.isPrimary,
      issuedAt: input.issuedAt ? new Date(`${input.issuedAt}T00:00:00.000Z`) : null,
    });
    if (!created) {
      throw new PatientServiceError("Patient not found.", 404, "NOT_FOUND");
    }
    await recordAuditEvent({
      actorUserId: user.id,
      action: "patient.identifier.create",
      entityType: "PatientIdentifier",
      entityId: created.id,
      outcome: "SUCCESS",
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: { patientId, identifierType: input.identifierType },
    });
    return created;
  } catch (error) {
    if (isPrismaUniqueViolation(error)) {
      throw new PatientServiceError(uniqueViolationMessage(error), 409, "CONFLICT");
    }
    throw error;
  }
}
