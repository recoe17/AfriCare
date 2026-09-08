import { NextResponse } from "next/server";

import { createApiError } from "@/lib/api/errors";
import { getClearedSessionCookieOptions, SESSION_COOKIE_NAME } from "@/lib/auth/cookies";
import { readSessionTokenFromCookieHeader } from "@/server/services/authorization.service";
import { resolveSessionUser } from "@/server/services/authorization.service";
import { logoutUser } from "@/server/services/auth.service";

export const dynamic = "force-dynamic";

function requestMeta(request: Request) {
  return {
    ipAddress:
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
      request.headers.get("x-real-ip"),
    userAgent: request.headers.get("user-agent"),
  };
}

export async function POST(request: Request) {
  try {
    const token = readSessionTokenFromCookieHeader(request.headers.get("cookie"));
    const user = await resolveSessionUser(token);
    await logoutUser(user, requestMeta(request));

    const response = NextResponse.json(
      { ok: true },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
    response.cookies.set(SESSION_COOKIE_NAME, "", getClearedSessionCookieOptions());
    return response;
  } catch {
    console.error("Logout failed unexpectedly");
    const response = NextResponse.json(
      createApiError("INTERNAL_ERROR", "Unable to sign out. Please try again."),
      { status: 500 },
    );
    response.cookies.set(SESSION_COOKIE_NAME, "", getClearedSessionCookieOptions());
    return response;
  }
}
