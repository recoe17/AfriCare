import { z } from "zod";

import { QUALITY_CATEGORIES } from "@/lib/data-quality/categories";

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const dataQualityQuerySchema = z
  .object({
    category: z.enum(Object.keys(QUALITY_CATEGORIES) as [keyof typeof QUALITY_CATEGORIES, ...(keyof typeof QUALITY_CATEGORIES)[]]).optional(),
    from: day.optional(),
    to: day.optional(),
    facilityId: z.string().uuid().optional(),
    page: z.coerce.number().int().min(1).max(1000).default(1),
    pageSize: z.coerce.number().int().min(1).max(20).default(20),
  })
  .strict();

export type DataQualityQuery = z.infer<typeof dataQualityQuerySchema>;
