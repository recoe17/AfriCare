import { MedicationStatus } from "@prisma/client";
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
  }, "Date is out of acceptable range");

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined));

const optionalDate = dateOnlySchema.optional().transform((v) => v);

export const medicationStatusSchema = z.nativeEnum(MedicationStatus);

export const createMedicationSchema = z
  .object({
    medicationName: z
      .string()
      .trim()
      .min(1, "Medication name is required")
      .max(255, "Medication name must be at most 255 characters"),
    dosage: optionalText(100),
    frequency: optionalText(100),
    route: optionalText(64),
    durationText: optionalText(100),
    startDate: optionalDate,
    endDate: optionalDate,
    status: medicationStatusSchema.optional().default(MedicationStatus.ACTIVE),
    notes: optionalText(5000),
  })
  .superRefine((data, ctx) => {
    if (data.startDate && data.endDate && data.endDate < data.startDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "End date cannot be before start date",
        path: ["endDate"],
      });
    }
  });

export const updateMedicationStatusSchema = z.object({
  status: medicationStatusSchema,
});

export const listMedicationsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
  encounterId: z.string().uuid().optional(),
  status: medicationStatusSchema.optional(),
});

export type CreateMedicationInput = z.infer<typeof createMedicationSchema>;
export type UpdateMedicationStatusInput = z.infer<typeof updateMedicationStatusSchema>;
export type ListMedicationsQuery = z.infer<typeof listMedicationsQuerySchema>;
