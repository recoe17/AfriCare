import { z } from "zod";

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const assistantAskSchema = z
  .object({
    question: z.string().trim().min(3).max(300),
    from: day.optional(),
    to: day.optional(),
    facilityId: z.string().uuid().optional(),
  })
  .strict();

export type AssistantAskInput = z.infer<typeof assistantAskSchema>;
