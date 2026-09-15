import { AllergySeverity, AllergyStatus } from "@prisma/client";
import { z } from "zod";

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined));

export const allergySeveritySchema = z.nativeEnum(AllergySeverity);
export const allergyStatusSchema = z.nativeEnum(AllergyStatus);

export const createAllergySchema = z.object({
  allergen: z
    .string()
    .trim()
    .min(1, "Allergen is required")
    .max(255, "Allergen must be at most 255 characters"),
  reaction: optionalText(255),
  severity: allergySeveritySchema.optional().default(AllergySeverity.UNKNOWN),
  status: allergyStatusSchema.optional().default(AllergyStatus.ACTIVE),
  recordedAt: z
    .string()
    .trim()
    .optional()
    .refine((value) => value === undefined || !Number.isNaN(Date.parse(value)), {
      message: "Invalid recorded date/time",
    }),
  notes: optionalText(5000),
});

export const updateAllergySchema = z
  .object({
    reaction: optionalText(255).nullable(),
    severity: allergySeveritySchema.optional(),
    status: allergyStatusSchema.optional(),
    notes: optionalText(5000).nullable(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field is required",
  });

export const listAllergiesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
  status: allergyStatusSchema.optional(),
});

export type CreateAllergyInput = z.infer<typeof createAllergySchema>;
export type UpdateAllergyInput = z.infer<typeof updateAllergySchema>;
export type ListAllergiesQuery = z.infer<typeof listAllergiesQuerySchema>;
