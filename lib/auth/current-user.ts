import { cookies, headers } from "next/headers";

import { SESSION_COOKIE_NAME } from "@/lib/auth/constants";
import type { AuthenticatedUser } from "@/server/domain/auth-context";
import {
  requireAuthenticatedUser,
  resolveSessionUser,
  type AuthzMeta,
} from "@/server/services/authorization.service";

export async function getRequestAuthMeta(): Promise<AuthzMeta> {
  const h = await headers();
  return {
    ipAddress: h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? h.get("x-real-ip"),
    userAgent: h.get("user-agent"),
  };
}

export async function getSessionTokenFromCookies(): Promise<string | undefined> {
  const jar = await cookies();
  return jar.get(SESSION_COOKIE_NAME)?.value;
}

export async function getCurrentUser(): Promise<AuthenticatedUser | null> {
  const token = await getSessionTokenFromCookies();
  return resolveSessionUser(token);
}

export async function requireCurrentUser(): Promise<AuthenticatedUser> {
  const token = await getSessionTokenFromCookies();
  const meta = await getRequestAuthMeta();
  return requireAuthenticatedUser(token, meta);
}
