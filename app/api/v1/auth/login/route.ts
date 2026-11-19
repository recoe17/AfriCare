import { NextResponse } from "next/server";

import { createApiError } from "@/lib/api/errors";
import { getSessionCookieOptions, SESSION_COOKIE_NAME } from "@/lib/auth/cookies";
import { loginRequestSchema } from "@/lib/validation/auth";
import { AuthError, loginWithPassword } from "@/server/services/auth.service";

export const dynamic = "force-dynamic";
export const preferredRegion = "fra1";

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
    const body: unknown = await request.json();
    const parsed = loginRequestSchema.safeParse(body);
    if (!parsed.success) {
      // Same generic message as auth failures to reduce enumeration via validation detail.
      return NextResponse.json(createApiError("INVALID_CREDENTIALS", "Invalid credentials."), {
        status: 401,
      });
    }

    const result = await loginWithPassword(parsed.data, requestMeta(request));
    const response = NextResponse.json(
      { user: result.user },
      {
        status: 200,
        headers: { "Cache-Control": "no-store" },
      },
    );
    response.cookies.set(SESSION_COOKIE_NAME, result.token, getSessionCookieOptions());
    return response;
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json(createApiError(error.code, error.message), {
        status: error.status,
      });
    }
    if (error instanceof Error && error.name === "RateLimitError") {
      return NextResponse.json(createApiError("RATE_LIMITED", error.message), {
        status: 429,
      });
    }
    console.error("Login failed unexpectedly");
    return NextResponse.json(
      createApiError("INTERNAL_ERROR", "Unable to sign in. Please try again."),
      { status: 500 },
    );
  }
}
