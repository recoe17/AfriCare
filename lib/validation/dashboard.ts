import { z } from "zod";

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const dashboardQuerySchema = z
  .object({
    from: day.optional(),
    to: day.optional(),
    facilityId: z.string().uuid().optional(),
    districtId: z.string().uuid().optional(),
    provinceId: z.string().uuid().optional(),
    disease: z.enum(["CHOLERA", "TYPHOID"]).optional(),
    alertStatus: z.enum(["ACTIVE", "ACKNOWLEDGED", "RESOLVED", "DISMISSED"]).optional(),
  })
  .strict();

export type DashboardQuery = z.infer<typeof dashboardQuerySchema>;
