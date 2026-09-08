import { NextResponse } from "next/server";

import { createApiError } from "@/lib/api/errors";
import { publicUserView } from "@/server/domain/auth-context";
import { AuthError } from "@/server/services/auth.service";
import {
  readSessionTokenFromCookieHeader,
  requireAuthenticatedUser,
} from "@/server/services/authorization.service";

export const dynamic = "force-dynamic";

function requestMeta(request: Request) {
  return {
    ipAddress:
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
      request.headers.get("x-real-ip"),
    userAgent: request.headers.get("user-agent"),
  };
}

export async function GET(request: Request) {
  try {
    const token = readSessionTokenFromCookieHeader(request.headers.get("cookie"));
    const user = await requireAuthenticatedUser(token, requestMeta(request));
    return NextResponse.json(
      { user: publicUserView(user) },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json(createApiError(error.code, error.message), {
        status: error.status,
      });
    }
    console.error("auth/me failed unexpectedly");
    return NextResponse.json(
      createApiError("INTERNAL_ERROR", "Unable to load the current session."),
      { status: 500 },
    );
  }
}
