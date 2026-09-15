import { LabAbnormalFlag } from "@prisma/client";
import { z } from "zod";

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined));

const resultedAtSchema = z
  .string()
  .trim()
  .min(1, "Result date/time is required")
  .refine((value) => !Number.isNaN(Date.parse(value)), "Invalid result date/time")
  .refine((value) => {
    const year = new Date(value).getUTCFullYear();
    return year >= 1900 && year <= 2100;
  }, "Result date/time is out of acceptable range");

function optionalNumber() {
  return z.preprocess((value) => {
    if (value === null || value === undefined || value === "") return undefined;
    if (typeof value === "number") return value;
    if (typeof value === "string" && value.trim() !== "") {
      const num = Number(value);
      return Number.isFinite(num) ? num : value;
    }
    return value;
  }, z.number().finite("Numeric result must be a finite number").optional());
}

export const labAbnormalFlagSchema = z.nativeEnum(LabAbnormalFlag);

export const createLaboratoryResultSchema = z
  .object({
    testName: z
      .string()
      .trim()
      .min(1, "Test name is required")
      .max(255, "Test name must be at most 255 characters"),
    testCode: optionalText(64),
    numericValue: optionalNumber(),
    textualValue: optionalText(512),
    unit: optionalText(64),
    referenceRange: optionalText(128),
    abnormalFlag: labAbnormalFlagSchema.optional().default(LabAbnormalFlag.UNKNOWN),
    resultedAt: resultedAtSchema,
    notes: optionalText(5000),
    facilityId: z.string().uuid("Invalid facility").optional(),
  })
  .superRefine((data, ctx) => {
    if (data.numericValue === undefined && data.textualValue === undefined) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Provide a numeric value and/or a textual result",
        path: ["textualValue"],
      });
    }
  });

export const listLaboratoryResultsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
  encounterId: z.string().uuid().optional(),
});

export type CreateLaboratoryResultInput = z.infer<typeof createLaboratoryResultSchema>;
export type ListLaboratoryResultsQuery = z.infer<typeof listLaboratoryResultsQuerySchema>;
