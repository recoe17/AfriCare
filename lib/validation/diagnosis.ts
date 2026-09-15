import { DiagnosisType } from "@prisma/client";
import { z } from "zod";

const dateOnlySchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD")
  .refine((value) => {
    const date = new Date(`${value}T00:00:00.000Z`);
    if (Number.isNaN(date.getTime())) return false;
    const year = date.getUTCFullYear();
    return year >= 1900 && year <= 2100;
  }, "Diagnosis date is out of acceptable range");

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined));

export const diagnosisTypeSchema = z.nativeEnum(DiagnosisType);

export const createDiagnosisSchema = z.object({
  diagnosisName: z
    .string()
    .trim()
    .min(1, "Diagnosis name is required")
    .max(255, "Diagnosis name must be at most 255 characters"),
  diagnosisCode: optionalText(32),
  diagnosisType: diagnosisTypeSchema.optional().default(DiagnosisType.PROVISIONAL),
  diagnosedAt: dateOnlySchema,
  notes: optionalText(5000),
});

export const listDiagnosesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
  encounterId: z.string().uuid().optional(),
});

export type CreateDiagnosisInput = z.infer<typeof createDiagnosisSchema>;
export type ListDiagnosesQuery = z.infer<typeof listDiagnosesQuerySchema>;
