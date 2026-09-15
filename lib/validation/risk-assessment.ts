import { z } from "zod";

const riskDiseaseSchema = z.enum([
  "DIABETES",
  "HYPERTENSION",
  "CARDIOVASCULAR_DISEASE",
]);

const modelIdListSchema = z.array(z.string().min(3).max(64)).min(1).max(2);

export const createRiskAssessmentSchema = z
  .object({
    patientId: z.string().uuid(),
    encounterId: z.string().uuid().optional().nullable(),
    diseases: z.array(riskDiseaseSchema).min(1).max(3),
    models: z
      .object({
        DIABETES: modelIdListSchema.optional(),
        HYPERTENSION: modelIdListSchema.optional(),
        CARDIOVASCULAR_DISEASE: modelIdListSchema.optional(),
      })
      .strict()
      .optional(),
    notes: z.string().max(2000).optional().nullable(),
    idempotencyKey: z.string().uuid().optional(),
  })
  .strict()
  .superRefine((value, ctx) => {
    const unique = new Set(value.diseases);
    if (unique.size !== value.diseases.length) {
      ctx.addIssue({
        code: "custom",
        message: "Duplicate diseases are not allowed.",
        path: ["diseases"],
      });
    }
  });

export type CreateRiskAssessmentInput = z.infer<typeof createRiskAssessmentSchema>;

export const listRiskAssessmentsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
});

export type ListRiskAssessmentsQuery = z.infer<typeof listRiskAssessmentsQuerySchema>;
