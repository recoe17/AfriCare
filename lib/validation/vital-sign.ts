import { z } from "zod";

import { calculateBmi } from "@/lib/vitals/bmi";

const recordedAtSchema = z
  .string()
  .trim()
  .min(1, "Observation date/time is required")
  .refine((value) => !Number.isNaN(Date.parse(value)), "Invalid observation date/time")
  .refine((value) => {
    const date = new Date(value);
    const year = date.getUTCFullYear();
    return year >= 1900 && year <= 2100;
  }, "Observation date/time is out of acceptable range");

/** Empty string / null / undefined → undefined (partial observations allowed). */
function optionalMeasurement(schema: z.ZodType<number>) {
  return z.preprocess((value) => {
    if (value === null || value === undefined || value === "") return undefined;
    if (typeof value === "number") return value;
    if (typeof value === "string" && value.trim() !== "") {
      const num = Number(value);
      return Number.isFinite(num) ? num : value;
    }
    return value;
  }, schema.optional());
}

const systolicSchema = z
  .number()
  .int("Systolic BP must be a whole number")
  .positive("Systolic BP must be positive")
  .max(300, "Systolic BP is out of acceptable range");

const diastolicSchema = z
  .number()
  .int("Diastolic BP must be a whole number")
  .positive("Diastolic BP must be positive")
  .max(200, "Diastolic BP is out of acceptable range");

const heartRateSchema = z
  .number()
  .int("Heart rate must be a whole number")
  .positive("Heart rate must be positive")
  .max(350, "Heart rate is out of acceptable range");

const respiratoryRateSchema = z
  .number()
  .int("Respiratory rate must be a whole number")
  .positive("Respiratory rate must be positive")
  .max(120, "Respiratory rate is out of acceptable range");

const temperatureSchema = z
  .number()
  .min(14, "Temperature is out of acceptable range")
  .max(45, "Temperature is out of acceptable range");

const spo2Schema = z
  .number()
  .min(0, "Oxygen saturation cannot be negative")
  .max(100, "Oxygen saturation cannot exceed 100%");

const heightSchema = z
  .number()
  .positive("Height must be positive")
  .max(300, "Height is out of acceptable range");

const weightSchema = z
  .number()
  .positive("Weight must be positive")
  .max(700, "Weight is out of acceptable range");

export const createVitalSignSchema = z
  .object({
    encounterId: z.string().uuid("Invalid encounter"),
    recordedAt: recordedAtSchema.optional(),
    systolicBp: optionalMeasurement(systolicSchema),
    diastolicBp: optionalMeasurement(diastolicSchema),
    heartRate: optionalMeasurement(heartRateSchema),
    respiratoryRate: optionalMeasurement(respiratoryRateSchema),
    temperatureC: optionalMeasurement(temperatureSchema),
    oxygenSaturation: optionalMeasurement(spo2Schema),
    heightCm: optionalMeasurement(heightSchema),
    weightKg: optionalMeasurement(weightSchema),
  })
  .strict()
  .superRefine((data, ctx) => {
    const hasAny =
      data.systolicBp !== undefined ||
      data.diastolicBp !== undefined ||
      data.heartRate !== undefined ||
      data.respiratoryRate !== undefined ||
      data.temperatureC !== undefined ||
      data.oxygenSaturation !== undefined ||
      data.heightCm !== undefined ||
      data.weightKg !== undefined;
    if (!hasAny) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "At least one vital-sign measurement is required",
        path: ["_form"],
      });
    }
    if (
      (data.systolicBp !== undefined && data.diastolicBp === undefined) ||
      (data.diastolicBp !== undefined && data.systolicBp === undefined)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Both systolic and diastolic blood pressure are required together",
        path: ["systolicBp"],
      });
    }
    if (
      data.systolicBp !== undefined &&
      data.diastolicBp !== undefined &&
      data.systolicBp <= data.diastolicBp
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Systolic BP must be greater than diastolic BP",
        path: ["systolicBp"],
      });
    }
  });

/** Create from encounter route — encounterId comes from the path. */
export const createVitalSignForEncounterSchema = z
  .object({
    recordedAt: recordedAtSchema.optional(),
    systolicBp: optionalMeasurement(systolicSchema),
    diastolicBp: optionalMeasurement(diastolicSchema),
    heartRate: optionalMeasurement(heartRateSchema),
    respiratoryRate: optionalMeasurement(respiratoryRateSchema),
    temperatureC: optionalMeasurement(temperatureSchema),
    oxygenSaturation: optionalMeasurement(spo2Schema),
    heightCm: optionalMeasurement(heightSchema),
    weightKg: optionalMeasurement(weightSchema),
  })
  .strict()
  .superRefine((data, ctx) => {
    const hasAny =
      data.systolicBp !== undefined ||
      data.diastolicBp !== undefined ||
      data.heartRate !== undefined ||
      data.respiratoryRate !== undefined ||
      data.temperatureC !== undefined ||
      data.oxygenSaturation !== undefined ||
      data.heightCm !== undefined ||
      data.weightKg !== undefined;
    if (!hasAny) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "At least one vital-sign measurement is required",
        path: ["_form"],
      });
    }
    if (
      (data.systolicBp !== undefined && data.diastolicBp === undefined) ||
      (data.diastolicBp !== undefined && data.systolicBp === undefined)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Both systolic and diastolic blood pressure are required together",
        path: ["systolicBp"],
      });
    }
    if (
      data.systolicBp !== undefined &&
      data.diastolicBp !== undefined &&
      data.systolicBp <= data.diastolicBp
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Systolic BP must be greater than diastolic BP",
        path: ["systolicBp"],
      });
    }
  });

export const listVitalsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
  encounterId: z.string().uuid().optional(),
});

export type CreateVitalSignInput = z.infer<typeof createVitalSignSchema>;
export type CreateVitalSignForEncounterInput = z.infer<
  typeof createVitalSignForEncounterSchema
>;
export type ListVitalsQuery = z.infer<typeof listVitalsQuerySchema>;

/**
 * Soft clinical warnings — unusual but not rejected.
 * Returned to the client for awareness; never blocks persistence.
 */
export function clinicalWarnings(input: {
  systolicBp?: number | undefined;
  diastolicBp?: number | undefined;
  heartRate?: number | undefined;
  respiratoryRate?: number | undefined;
  temperatureC?: number | undefined;
  oxygenSaturation?: number | undefined;
  heightCm?: number | undefined;
  weightKg?: number | undefined;
}): string[] {
  const warnings: string[] = [];
  if (input.systolicBp !== undefined && (input.systolicBp < 70 || input.systolicBp > 200)) {
    warnings.push("Systolic blood pressure is outside the usual adult range.");
  }
  if (input.diastolicBp !== undefined && (input.diastolicBp < 40 || input.diastolicBp > 120)) {
    warnings.push("Diastolic blood pressure is outside the usual adult range.");
  }
  if (input.heartRate !== undefined && (input.heartRate < 40 || input.heartRate > 180)) {
    warnings.push("Heart rate is outside the usual adult range.");
  }
  if (
    input.respiratoryRate !== undefined &&
    (input.respiratoryRate < 8 || input.respiratoryRate > 40)
  ) {
    warnings.push("Respiratory rate is outside the usual adult range.");
  }
  if (input.temperatureC !== undefined && (input.temperatureC < 35 || input.temperatureC > 39)) {
    warnings.push("Temperature is outside the usual adult range.");
  }
  if (input.oxygenSaturation !== undefined && input.oxygenSaturation < 90) {
    warnings.push("Oxygen saturation is unusually low.");
  }
  const bmi = calculateBmi(input.heightCm, input.weightKg);
  if (bmi !== null && (bmi < 15 || bmi > 45)) {
    warnings.push("Calculated BMI is outside the usual adult range.");
  }
  return warnings;
}
