import { UserStatus } from "@prisma/client";

import { GENERIC_AUTH_ERROR, type PermissionCode, type RoleCode } from "@/lib/auth/constants";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { assertNotRateLimited } from "@/lib/auth/rate-limit";
import { createSessionToken } from "@/lib/auth/session";
import type { LoginRequest } from "@/lib/validation/auth";
import {
  publicUserView,
  toAuthenticatedUser,
  type AuthenticatedUser,
} from "@/server/domain/auth-context";
import { findUserByEmailForAuth, findUserByIdForAuth } from "@/server/repositories/user.repository";
import { recordAuditEvent } from "@/server/services/audit.service";

let dummyPasswordHashPromise: Promise<string> | null = null;

function getDummyPasswordHash(): Promise<string> {
  if (!dummyPasswordHashPromise) {
    dummyPasswordHashPromise = hashPassword("__africare_dummy_password__");
  }
  return dummyPasswordHashPromise;
}

export class AuthError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(message: string, status = 401, code = "UNAUTHORIZED") {
    super(message);
    this.name = "AuthError";
    this.status = status;
    this.code = code;
  }
}

export type AuthRequestMeta = {
  ipAddress?: string | null;
  userAgent?: string | null;
};

export type LoginSuccess = {
  token: string;
  user: ReturnType<typeof publicUserView>;
};

/**
 * Authenticate with email + password.
 * Always returns GENERIC_AUTH_ERROR on failure to avoid user enumeration.
 */
export async function loginWithPassword(
  input: LoginRequest,
  meta: AuthRequestMeta = {},
): Promise<LoginSuccess> {
  const emailKey = input.email.trim().toLowerCase();
  assertNotRateLimited(`login:${meta.ipAddress ?? "unknown"}:${emailKey}`);

  const user = await findUserByEmailForAuth(emailKey);

  const passwordOk = user
    ? await verifyPassword(user.passwordHash, input.password)
    : await verifyPassword(await getDummyPasswordHash(), input.password);

  if (!user || !passwordOk || user.status !== UserStatus.ACTIVE) {
    await recordAuditEvent({
      actorUserId: user?.id ?? null,
      action: "auth.login",
      entityType: "User",
      entityId: user?.id ?? null,
      outcome: "FAILURE",
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: {
        reason: !user
          ? "unknown_or_invalid"
          : user.status !== UserStatus.ACTIVE
            ? "inactive_or_suspended"
            : "invalid_password",
      },
    });
    throw new AuthError(GENERIC_AUTH_ERROR, 401, "INVALID_CREDENTIALS");
  }

  const token = await createSessionToken({ sub: user.id, email: user.email });
  const authenticated = toAuthenticatedUser(user);

  await recordAuditEvent({
    actorUserId: user.id,
    action: "auth.login",
    entityType: "User",
    entityId: user.id,
    outcome: "SUCCESS",
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  return { token, user: publicUserView(authenticated) };
}

export async function logoutUser(
  user: AuthenticatedUser | null,
  meta: AuthRequestMeta = {},
): Promise<void> {
  await recordAuditEvent({
    actorUserId: user?.id ?? null,
    action: "auth.logout",
    entityType: "User",
    entityId: user?.id ?? null,
    outcome: "SUCCESS",
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });
}

export async function loadAuthenticatedUser(userId: string): Promise<AuthenticatedUser | null> {
  const user = await findUserByIdForAuth(userId);
  if (!user || user.status !== UserStatus.ACTIVE) {
    return null;
  }
  return toAuthenticatedUser(user);
}

export function userHasRole(user: AuthenticatedUser, role: RoleCode): boolean {
  return user.roles.includes(role);
}

export function userHasPermission(user: AuthenticatedUser, permission: PermissionCode): boolean {
  return user.permissions.includes(permission);
}

export function userHasFacilityAccess(user: AuthenticatedUser, facilityId: string): boolean {
  return user.facilities.some((f) => f.id === facilityId);
}
