import { EncounterStatus, EncounterType } from "@prisma/client";
import { z } from "zod";

export const encounterTypeSchema = z.nativeEnum(EncounterType);
export const encounterStatusSchema = z.nativeEnum(EncounterStatus);

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined));

const optionalNullableText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullable()
    .optional()
    .transform((v) => {
      if (v === null) return null;
      if (v === undefined) return undefined;
      return v.length > 0 ? v : null;
    });

/** Reject clearly malformed timestamps; allow historical dates. */
const encounterAtSchema = z
  .string()
  .trim()
  .min(1, "Encounter date/time is required")
  .refine((value) => !Number.isNaN(Date.parse(value)), "Invalid encounter date/time")
  .refine((value) => {
    const date = new Date(value);
    const year = date.getUTCFullYear();
    return year >= 1900 && year <= 2100;
  }, "Encounter date/time is out of acceptable range");

export const createEncounterSchema = z.object({
  facilityId: z.string().uuid("Invalid facility"),
  encounterType: encounterTypeSchema,
  encounterAt: encounterAtSchema,
  chiefComplaint: optionalText(2000),
  clinicalNotes: optionalText(10000),
  attendingUserId: z.string().uuid("Invalid attending user").optional(),
  status: z
    .enum([EncounterStatus.SCHEDULED, EncounterStatus.IN_PROGRESS])
    .optional()
    .default(EncounterStatus.IN_PROGRESS),
});

export const updateEncounterSchema = z
  .object({
    encounterType: encounterTypeSchema.optional(),
    encounterAt: encounterAtSchema.optional(),
    chiefComplaint: optionalNullableText(2000),
    clinicalNotes: optionalNullableText(10000),
    attendingUserId: z.string().uuid("Invalid attending user").nullable().optional(),
    status: z
      .enum([
        EncounterStatus.SCHEDULED,
        EncounterStatus.IN_PROGRESS,
        EncounterStatus.CANCELLED,
      ])
      .optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field is required",
  });

export const listEncountersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
  status: encounterStatusSchema.optional(),
});

export type CreateEncounterInput = z.infer<typeof createEncounterSchema>;
export type UpdateEncounterInput = z.infer<typeof updateEncounterSchema>;
export type ListEncountersQuery = z.infer<typeof listEncountersQuerySchema>;
