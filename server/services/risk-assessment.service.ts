import { randomUUID } from "crypto";

import { PERMISSIONS } from "@/lib/auth/constants";
import { mapBinaryToRiskClassification } from "@/lib/risk/classification";
import { assertRiskCreateNotRateLimited, RiskRateLimitError } from "@/lib/risk/rate-limit";
import {
  MODEL_META,
  resolveModelsForDisease,
  type RegisteredModelId,
} from "@/lib/risk/model-policy";
import type { CreateRiskAssessmentInput } from "@/lib/validation/risk-assessment";
import type { AuthenticatedUser } from "@/server/domain/auth-context";
import { authorizedFacilityIds } from "@/server/domain/patient-errors";
import { RiskAssessmentServiceError } from "@/server/domain/risk-assessment-errors";
import { assertPatientMatchesParent } from "@/server/domain/schema-invariants";
import {
  MlApiClientError,
  mlPredict,
} from "@/server/integrations/ml-api.client";
import { findEncounterByIdInFacilities } from "@/server/repositories/encounter.repository";
import { findPatientByIdInFacilities } from "@/server/repositories/patient.repository";
import {
  createCompletedRiskAssessmentTransactional,
  findRiskAssessmentByIdempotencyNote,
  findRiskAssessmentByIdInFacilities,
  findRiskAssessmentsForPatientPaged,
} from "@/server/repositories/risk-assessment.repository";
import { recordAuditEvent } from "@/server/services/audit.service";
import {
  requirePermission,
  requirePermissionInFacility,
  type AuthzMeta,
} from "@/server/services/authorization.service";
import { extractFeatures } from "@/server/services/risk-feature-extraction.service";

const CLINICAL_DISCLAIMER =
  "These results are model-estimated risk classifications and are not a confirmed medical diagnosis or substitute for clinical judgment.";

function toDto(
  assessment: NonNullable<
    Awaited<ReturnType<typeof findRiskAssessmentByIdInFacilities>>
  >,
) {
  return {
    id: assessment.id,
    patientId: assessment.patientId,
    encounterId: assessment.encounterId,
    assessedAt: assessment.assessedAt.toISOString(),
    status: assessment.status,
    notes: assessment.notes,
    diseases: assessment.diseases.map((d) => d.disease),
    predictions: assessment.predictions.map((p) => ({
      id: p.id,
      disease: p.disease,
      algorithm: p.algorithm,
      modelName: p.modelName,
      modelVersion: p.modelVersion,
      riskClassification: p.riskClassification,
      probabilityScore:
        p.probabilityScore == null
          ? null
          : typeof p.probabilityScore === "number"
            ? p.probabilityScore
            : p.probabilityScore.toNumber(),
      predictedAt: p.predictedAt.toISOString(),
      featureSchemaVersion: p.featureSchemaVersion,
      disclaimerCode: p.disclaimerCode,
      mlRequestId: p.mlRequestId,
      predictionType: "model_estimated_risk_classification",
    })),
    requestedBy: assessment.requestedBy,
    encounter: assessment.encounter,
    clinicalDisclaimer: CLINICAL_DISCLAIMER,
    createdAt: assessment.createdAt.toISOString(),
  };
}

async function resolveAccessiblePatient(user: AuthenticatedUser, patientId: string) {
  const facilityIds = authorizedFacilityIds(user);
  const patient = await findPatientByIdInFacilities(patientId, facilityIds);
  if (!patient) {
    throw new RiskAssessmentServiceError("Patient not found.", 404, "RISK_PATIENT_NOT_FOUND");
  }
  return patient;
}

function idempotencyToken(key: string) {
  return `[idempotency:${key}]`;
}

export async function getRiskAssessmentById(
  user: AuthenticatedUser,
  id: string,
  meta: AuthzMeta = {},
) {
  await requirePermission(user, PERMISSIONS.RISK_ASSESSMENT_READ, meta);
  const facilityIds = authorizedFacilityIds(user);
  const assessment = await findRiskAssessmentByIdInFacilities(id, facilityIds);
  if (!assessment) {
    throw new RiskAssessmentServiceError("Risk assessment not found.", 404, "NOT_FOUND");
  }
  await recordAuditEvent({
    actorUserId: user.id,
    action: "risk_assessment.view",
    entityType: "RiskAssessment",
    entityId: assessment.id,
    outcome: "SUCCESS",
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });
  return { assessment: toDto(assessment) };
}

export async function listPatientRiskAssessments(
  user: AuthenticatedUser,
  patientId: string,
  query: { page: number; pageSize: number },
  meta: AuthzMeta = {},
) {
  await requirePermission(user, PERMISSIONS.RISK_ASSESSMENT_READ, meta);
  const patient = await resolveAccessiblePatient(user, patientId);
  const facilityIds = authorizedFacilityIds(user);
  const skip = (query.page - 1) * query.pageSize;
  const { total, items } = await findRiskAssessmentsForPatientPaged({
    patientId: patient.id,
    facilityIds,
    skip,
    take: query.pageSize,
  });
  return {
    items: items.map((item) => toDto(item as NonNullable<Awaited<ReturnType<typeof findRiskAssessmentByIdInFacilities>>>)),
    page: query.page,
    pageSize: query.pageSize,
    total,
    totalPages: Math.max(1, Math.ceil(total / query.pageSize) || 1),
    clinicalDisclaimer: CLINICAL_DISCLAIMER,
  };
}

export async function createRiskAssessment(
  user: AuthenticatedUser,
  input: CreateRiskAssessmentInput,
  meta: AuthzMeta = {},
) {
  const assessedAt = new Date();
  const diseases = [...new Set(input.diseases)];

  if (diseases.length < 1 || diseases.length > 3) {
    throw new RiskAssessmentServiceError(
      "Select between 1 and 3 diseases.",
      400,
      "RISK_INVALID_DISEASE_SELECTION",
    );
  }

  const patient = await resolveAccessiblePatient(user, input.patientId);
  await requirePermissionInFacility(
    user,
    PERMISSIONS.RISK_ASSESSMENT_CREATE,
    patient.registeredFacilityId,
    meta,
  );

  try {
    assertRiskCreateNotRateLimited(user.id);
  } catch (error) {
    if (error instanceof RiskRateLimitError) {
      await recordAuditEvent({
        actorUserId: user.id,
        action: "risk_assessment.create",
        entityType: "RiskAssessment",
        entityId: patient.id,
        outcome: "FAILURE",
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        metadata: { code: "RISK_RATE_LIMITED" },
      });
      throw new RiskAssessmentServiceError(
        "Too many risk assessment requests. Try again later.",
        429,
        "RISK_RATE_LIMITED",
      );
    }
    throw error;
  }

  if (!patient.isActive) {
    throw new RiskAssessmentServiceError(
      "Cannot create risk assessment for an inactive patient.",
      400,
      "RISK_PATIENT_NOT_FOUND",
    );
  }

  let encounterId: string | null = input.encounterId ?? null;
  if (encounterId) {
    const facilityIds = authorizedFacilityIds(user);
    const encounter = await findEncounterByIdInFacilities(encounterId, facilityIds);
    if (!encounter || encounter.patientId !== patient.id) {
      throw new RiskAssessmentServiceError(
        "Encounter not found.",
        404,
        "RISK_ENCOUNTER_NOT_FOUND",
      );
    }
    if (encounter.status === "CANCELLED") {
      throw new RiskAssessmentServiceError(
        "Cannot attach a risk assessment to a cancelled encounter.",
        400,
        "RISK_ENCOUNTER_NOT_FOUND",
      );
    }
    encounterId = encounter.id;
  }

  if (input.idempotencyKey) {
    const existing = await findRiskAssessmentByIdempotencyNote(
      patient.id,
      idempotencyToken(input.idempotencyKey),
    );
    if (existing) {
      return {
        assessment: toDto(
          existing as NonNullable<Awaited<ReturnType<typeof findRiskAssessmentByIdInFacilities>>>,
        ),
        idempotentReplay: true,
        clinicalDisclaimer: CLINICAL_DISCLAIMER,
      };
    }
  }

  // Resolve models per disease
  const jobs: { disease: (typeof diseases)[number]; modelId: RegisteredModelId }[] = [];
  for (const disease of diseases) {
    const requested = input.models?.[disease];
    const resolved = resolveModelsForDisease(disease, requested);
    if (!resolved.ok) {
      throw new RiskAssessmentServiceError(resolved.message, 400, resolved.code);
    }
    for (const modelId of resolved.models) {
      jobs.push({ disease, modelId });
    }
  }

  // Feature extraction for all jobs before any ML call
  const extractions = [];
  for (const job of jobs) {
    const extraction = await extractFeatures(patient.id, job.modelId, assessedAt);
    if (extraction.missingFeatures.length > 0 || !extraction.features) {
      await recordAuditEvent({
        actorUserId: user.id,
        action: "risk_assessment.create",
        entityType: "RiskAssessment",
        entityId: patient.id,
        outcome: "FAILURE",
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        metadata: {
          code: "RISK_MISSING_FEATURES",
          modelId: job.modelId,
          missingFeatures: extraction.missingFeatures,
        },
      });
      throw new RiskAssessmentServiceError(
        "Required model features are not available from the clinical record at assessment time.",
        422,
        "RISK_MISSING_FEATURES",
        {
          modelId: job.modelId,
          disease: job.disease,
          missingFeatures: extraction.missingFeatures,
          note:
            "Phase 4B research models require features AfriCare Phase 3 does not fully collect. Values are never invented.",
        },
      );
    }
    extractions.push({ ...job, features: extraction.features, traces: extraction.traces });
  }

  // All ML calls before persistence
  const mlResults = [];
  try {
    for (const item of extractions) {
      const modelMeta = MODEL_META[item.modelId];
      const correlationId = randomUUID();
      const ml = await mlPredict(
        { model_id: item.modelId, features: item.features },
        modelMeta.mlDisease,
        { correlationId },
      );
      if (ml.model_id !== item.modelId) {
        throw new RiskAssessmentServiceError(
          "ML response model mismatch.",
          502,
          "RISK_ML_RESPONSE_INVALID",
        );
      }
      mlResults.push({
        disease: item.disease,
        modelId: item.modelId,
        features: item.features,
        ml,
      });
    }
  } catch (error) {
    await recordAuditEvent({
      actorUserId: user.id,
      action: "risk_assessment.create",
      entityType: "RiskAssessment",
      entityId: patient.id,
      outcome: "FAILURE",
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: {
        code:
          error instanceof MlApiClientError
            ? error.code
            : error instanceof RiskAssessmentServiceError
              ? error.code
              : "RISK_ML_SERVICE_UNAVAILABLE",
      },
    });
    if (error instanceof MlApiClientError) {
      throw new RiskAssessmentServiceError(error.message, error.status, error.code);
    }
    throw error;
  }

  const notesParts = [
    input.notes?.trim() || null,
    input.idempotencyKey ? idempotencyToken(input.idempotencyKey) : null,
  ].filter(Boolean);

  try {
    const assessment = await createCompletedRiskAssessmentTransactional({
      patientId: patient.id,
      requestedById: user.id,
      encounterId,
      assessedAt,
      notes: notesParts.length ? notesParts.join("\n") : null,
      diseases,
      predictions: mlResults.map((row) => {
        const modelMeta = MODEL_META[row.modelId];
        assertPatientMatchesParent(patient.id, patient.id, "RiskPrediction");
        return {
          disease: row.disease,
          algorithm: modelMeta.algorithm,
          modelName: row.modelId,
          modelVersion: row.ml.model_version ?? "0.1.0-research",
          riskClassification: mapBinaryToRiskClassification(
            row.ml.risk_class === 1 ? 1 : 0,
          ),
          probabilityScore: row.ml.risk_probability,
          featureSnapshot: {
            modelId: row.modelId,
            features: row.features,
            threshold: row.ml.threshold,
            predictionType: row.ml.prediction_type,
          },
          featureSchemaVersion: row.ml.feature_schema_version,
          disclaimerCode: "DECISION_SUPPORT_NOT_DIAGNOSIS",
          mlRequestId: row.ml.correlation_id,
          predictedAt: assessedAt,
        };
      }),
    });

    await recordAuditEvent({
      actorUserId: user.id,
      action: "risk_assessment.create",
      entityType: "RiskAssessment",
      entityId: assessment.id,
      outcome: "SUCCESS",
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: {
        diseases,
        modelIds: mlResults.map((r) => r.modelId),
        predictionCount: mlResults.length,
      },
    });

    return {
      assessment: toDto(
        assessment as NonNullable<Awaited<ReturnType<typeof findRiskAssessmentByIdInFacilities>>>,
      ),
      idempotentReplay: false,
      clinicalDisclaimer: CLINICAL_DISCLAIMER,
    };
  } catch {
    await recordAuditEvent({
      actorUserId: user.id,
      action: "risk_assessment.create",
      entityType: "RiskAssessment",
      entityId: patient.id,
      outcome: "FAILURE",
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: { code: "RISK_PERSISTENCE_FAILED" },
    });
    throw new RiskAssessmentServiceError(
      "Unable to persist risk assessment.",
      500,
      "RISK_PERSISTENCE_FAILED",
    );
  }
}
