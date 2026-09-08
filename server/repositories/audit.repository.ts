import type { AuditOutcome, Prisma } from "@prisma/client";

import { prisma } from "@/lib/db/prisma";

export type CreateAuditLogInput = {
  actorUserId?: string | null | undefined;
  action: string;
  entityType: string;
  entityId?: string | null | undefined;
  outcome: AuditOutcome;
  ipAddress?: string | null | undefined;
  userAgent?: string | null | undefined;
  metadata?: Prisma.InputJsonValue | undefined;
};

/**
 * Append-only audit writes. Do not expose update/delete helpers.
 */
export async function appendAuditLog(input: CreateAuditLogInput) {
  const data: Prisma.AuditLogUncheckedCreateInput = {
    actorUserId: input.actorUserId ?? null,
    action: input.action,
    entityType: input.entityType,
    entityId: input.entityId ?? null,
    outcome: input.outcome,
    ipAddress: input.ipAddress ?? null,
    userAgent: input.userAgent ?? null,
  };

  if (input.metadata !== undefined) {
    data.metadata = input.metadata;
  }

  return prisma.auditLog.create({ data });
}
