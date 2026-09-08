import type { PermissionCode, RoleCode } from "@/lib/auth/constants";
import { SESSION_COOKIE_NAME } from "@/lib/auth/constants";
import { verifySessionToken } from "@/lib/auth/session";
import type { AuthenticatedUser } from "@/server/domain/auth-context";
import {
  AuthError,
  loadAuthenticatedUser,
  userHasFacilityAccess,
  userHasPermission,
  userHasRole,
} from "@/server/services/auth.service";
import { recordAuditEvent } from "@/server/services/audit.service";

export type AuthzMeta = {
  ipAddress?: string | null;
  userAgent?: string | null;
};

async function deny(
  user: AuthenticatedUser | null,
  action: string,
  meta: AuthzMeta,
  message: string,
): Promise<never> {
  await recordAuditEvent({
    actorUserId: user?.id ?? null,
    action,
    entityType: "Authorization",
    entityId: user?.id ?? null,
    outcome: "DENIED",
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    metadata: { message },
  });
  throw new AuthError(message, 403, "FORBIDDEN");
}

/**
 * Resolve the current authenticated user from a session cookie value.
 */
export async function resolveSessionUser(
  sessionToken: string | undefined | null,
): Promise<AuthenticatedUser | null> {
  if (!sessionToken) return null;
  const payload = await verifySessionToken(sessionToken);
  if (!payload) return null;
  return loadAuthenticatedUser(payload.sub);
}

export async function requireAuthenticatedUser(
  sessionToken: string | undefined | null,
  meta: AuthzMeta = {},
): Promise<AuthenticatedUser> {
  const user = await resolveSessionUser(sessionToken);
  if (!user) {
    await recordAuditEvent({
      action: "authz.require_authenticated",
      entityType: "Authorization",
      outcome: "DENIED",
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
    throw new AuthError("Authentication required.", 401, "UNAUTHENTICATED");
  }
  return user;
}

export async function requirePermission(
  user: AuthenticatedUser,
  permission: PermissionCode,
  meta: AuthzMeta = {},
): Promise<void> {
  if (!userHasPermission(user, permission)) {
    await deny(user, "authz.require_permission", meta, "Forbidden.");
  }
}

export async function requireRole(
  user: AuthenticatedUser,
  role: RoleCode,
  meta: AuthzMeta = {},
): Promise<void> {
  if (!userHasRole(user, role)) {
    await deny(user, "authz.require_role", meta, "Forbidden.");
  }
}

export async function requireFacilityAccess(
  user: AuthenticatedUser,
  facilityId: string,
  meta: AuthzMeta = {},
): Promise<void> {
  if (!userHasFacilityAccess(user, facilityId)) {
    await deny(user, "authz.require_facility", meta, "Forbidden.");
  }
}

export async function requirePermissionInFacility(
  user: AuthenticatedUser,
  permission: PermissionCode,
  facilityId: string,
  meta: AuthzMeta = {},
): Promise<void> {
  if (!userHasPermission(user, permission) || !userHasFacilityAccess(user, facilityId)) {
    await deny(user, "authz.require_permission_in_facility", meta, "Forbidden.");
  }
}

export function readSessionTokenFromCookieHeader(cookieHeader: string | null): string | undefined {
  if (!cookieHeader) return undefined;
  const parts = cookieHeader.split(";").map((p) => p.trim());
  const match = parts.find((p) => p.startsWith(`${SESSION_COOKIE_NAME}=`));
  if (!match) return undefined;
  return decodeURIComponent(match.slice(SESSION_COOKIE_NAME.length + 1));
}

export {
  userHasFacilityAccess,
  userHasPermission,
  userHasRole,
};
