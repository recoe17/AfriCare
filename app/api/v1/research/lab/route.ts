import { NextResponse } from "next/server";

import { createApiError } from "@/lib/api/errors";
import { PERMISSIONS } from "@/lib/auth/constants";
import { AuthError } from "@/server/services/auth.service";
import {
  readSessionTokenFromCookieHeader,
  requireAuthenticatedUser,
  requirePermission,
} from "@/server/services/authorization.service";
import { getLabCatalogue, ResearchLabError } from "@/server/research/lab";

export const dynamic = "force-dynamic";

function requestMeta(request: Request) {
  return {
    ipAddress: request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? request.headers.get("x-real-ip"),
    userAgent: request.headers.get("user-agent"),
  };
}

function handleError(error: unknown) {
  if (error instanceof AuthError) {
    return NextResponse.json(createApiError(error.code, error.message), { status: error.status });
  }
  if (error instanceof ResearchLabError) {
    return NextResponse.json(createApiError(error.code, error.message, { details: error.details }), { status: error.status });
  }
  return NextResponse.json(createApiError("INTERNAL_ERROR", "Unable to open the prediction lab."), { status: 500 });
}

export async function GET(request: Request) {
  try {
    const token = readSessionTokenFromCookieHeader(request.headers.get("cookie"));
    const meta = requestMeta(request);
    const user = await requireAuthenticatedUser(token, meta);
    await requirePermission(user, PERMISSIONS.RISK_ASSESSMENT_READ, meta);
    return NextResponse.json({ models: getLabCatalogue() }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return handleError(error);
  }
}
