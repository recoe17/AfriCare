import { IdentifierType, Sex } from "@prisma/client";
import { z } from "zod";

const nameField = z
  .string()
  .trim()
  .min(1, "Required")
  .max(100, "Must be at most 100 characters");

const optionalName = z
  .string()
  .trim()
  .max(100)
  .optional()
  .transform((v) => (v && v.length > 0 ? v : undefined));

const optionalPhone = z
  .string()
  .trim()
  .max(40)
  .optional()
  .transform((v) => (v && v.length > 0 ? v : undefined));

const optionalEmail = z
  .string()
  .trim()
  .max(255)
  .optional()
  .transform((v) => (v && v.length > 0 ? v : undefined))
  .refine((v) => v === undefined || z.string().email().safeParse(v).success, {
    message: "Invalid email address",
  });

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined));

export const sexSchema = z.nativeEnum(Sex);
export const identifierTypeSchema = z.nativeEnum(IdentifierType);

export const createPatientSchema = z.object({
  firstName: nameField,
  middleName: optionalName,
  surname: nameField,
  dateOfBirth: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD")
    .refine((value) => {
      const date = new Date(`${value}T00:00:00.000Z`);
      if (Number.isNaN(date.getTime())) return false;
      const today = new Date();
      const todayUtc = new Date(
        Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()),
      );
      return date <= todayUtc;
    }, "Date of birth cannot be in the future"),
  sex: sexSchema,
  registeredFacilityId: z.string().uuid("Invalid facility"),
  phone: optionalPhone,
  email: optionalEmail,
  addressLine: optionalText(255),
  cityOrVillage: optionalText(120),
  emergencyContactName: optionalText(160),
  emergencyContactPhone: optionalPhone,
  nationalId: z
    .string()
    .trim()
    .max(64)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined)),
  otherIdentifier: z
    .string()
    .trim()
    .max(64)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined)),
  /** When true (default), auto-generate a facility MRN. */
  generateMrn: z.boolean().optional().default(true),
  /** Optional manual MRN when generateMrn is false. */
  facilityMrn: z
    .string()
    .trim()
    .max(64)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined)),
});

export const updatePatientSchema = z
  .object({
    firstName: nameField.optional(),
    middleName: optionalName.nullable(),
    surname: nameField.optional(),
    dateOfBirth: z
      .string()
      .trim()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD")
      .refine((value) => {
        const date = new Date(`${value}T00:00:00.000Z`);
        if (Number.isNaN(date.getTime())) return false;
        const today = new Date();
        const todayUtc = new Date(
          Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()),
        );
        return date <= todayUtc;
      }, "Date of birth cannot be in the future")
      .optional(),
    sex: sexSchema.optional(),
    phone: optionalPhone.nullable(),
    email: optionalEmail.nullable(),
    addressLine: optionalText(255).nullable(),
    cityOrVillage: optionalText(120).nullable(),
    emergencyContactName: optionalText(160).nullable(),
    emergencyContactPhone: optionalPhone.nullable(),
  })
  .refine((obj) => Object.keys(obj).length > 0, {
    message: "At least one field must be provided",
  });

export const listPatientsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
  q: z
    .string()
    .trim()
    .max(100)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined)),
  facilityId: z
    .string()
    .uuid()
    .optional()
    .or(z.literal("").transform(() => undefined)),
  status: z.enum(["active", "inactive", "all"]).default("active"),
  scoring: z.enum(["all", "ready", "missing"]).default("all"),
});

export const createIdentifierSchema = z.object({
  identifierType: identifierTypeSchema,
  identifierValue: z.string().trim().min(1).max(64),
  facilityId: z.string().uuid().optional(),
  isPrimary: z.boolean().optional().default(false),
  issuedAt: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
});

export type CreatePatientInput = z.infer<typeof createPatientSchema>;
export type UpdatePatientInput = z.infer<typeof updatePatientSchema>;
export type ListPatientsQuery = z.infer<typeof listPatientsQuerySchema>;
export type CreateIdentifierInput = z.infer<typeof createIdentifierSchema>;
