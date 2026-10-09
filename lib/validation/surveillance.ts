import { z } from "zod";

const disease = z.enum(["CHOLERA", "TYPHOID"]);
const classification = z.enum(["SUSPECTED", "PROBABLE", "CONFIRMED", "DISCARDED"]);
const status = z.enum(["OPEN", "CLOSED", "UNDER_INVESTIGATION"]);
const dateOnly = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const createSurveillanceCaseSchema = z
  .object({
    disease,
    caseClassification: classification.optional(),
    patientId: z.string().uuid().optional().nullable(),
    facilityId: z.string().uuid(),
    reportDate: dateOnly,
    onsetDate: dateOnly.optional().nullable(),
    notes: z.string().max(4000).optional().nullable(),
  })
  .strict();

export const updateSurveillanceCaseSchema = z
  .object({
    caseClassification: classification.optional(),
    status: status.optional(),
    onsetDate: dateOnly.optional().nullable(),
    notes: z.string().max(4000).optional().nullable(),
  })
  .strict();

export const listSurveillanceCasesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
  disease: disease.optional(),
  status: status.optional(),
  facilityId: z.string().uuid().optional(),
  districtId: z.string().uuid().optional(),
  provinceId: z.string().uuid().optional(),
  /** Inclusive UTC days filtered on case reportDate. */
  from: dateOnly.optional(),
  to: dateOnly.optional(),
});

export const listSurveillanceAlertsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
  disease: disease.optional(),
  /** Inclusive UTC days filtered on alert detectedAt. */
  from: dateOnly.optional(),
  to: dateOnly.optional(),
});

export const evaluateSurveillanceSchema = z
  .object({
    asOf: dateOnly.optional(),
    disease: disease.optional(),
  })
  .strict();

export const reviewAlertSchema = z
  .object({
    action: z.enum(["ACKNOWLEDGE", "RESOLVE", "DISMISS"]),
  })
  .strict();

export type CreateSurveillanceCaseInput = z.infer<typeof createSurveillanceCaseSchema>;
export type UpdateSurveillanceCaseInput = z.infer<typeof updateSurveillanceCaseSchema>;
export type ListSurveillanceCasesQuery = z.infer<typeof listSurveillanceCasesQuerySchema>;
export type ListSurveillanceAlertsQuery = z.infer<typeof listSurveillanceAlertsQuerySchema>;
export type EvaluateSurveillanceInput = z.infer<typeof evaluateSurveillanceSchema>;
export type ReviewAlertInput = z.infer<typeof reviewAlertSchema>;
