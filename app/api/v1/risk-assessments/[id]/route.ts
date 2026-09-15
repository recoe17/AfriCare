import { NextResponse } from "next/server";

import { createApiError } from "@/lib/api/errors";
import { RiskAssessmentServiceError } from "@/server/domain/risk-assessment-errors";
import { AuthError } from "@/server/services/auth.service";
import {
  readSessionTokenFromCookieHeader,
  requireAuthenticatedUser,
} from "@/server/services/authorization.service";
import { getRiskAssessmentById } from "@/server/services/risk-assessment.service";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

function requestMeta(request: Request) {
  return {
    ipAddress:
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
      request.headers.get("x-real-ip"),
    userAgent: request.headers.get("user-agent"),
  };
}

function handleError(error: unknown) {
  if (error instanceof AuthError) {
    return NextResponse.json(createApiError(error.code, error.message), {
      status: error.status,
    });
  }
  if (error instanceof RiskAssessmentServiceError) {
    return NextResponse.json(createApiError(error.code, error.message), {
      status: error.status,
    });
  }
  console.error("risk assessment detail route failed unexpectedly");
  return NextResponse.json(
    createApiError("INTERNAL_ERROR", "Unable to process the risk assessment request."),
    { status: 500 },
  );
}

export async function GET(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const token = readSessionTokenFromCookieHeader(request.headers.get("cookie"));
    const meta = requestMeta(request);
    const user = await requireAuthenticatedUser(token, meta);
    const result = await getRiskAssessmentById(user, id, meta);
    return NextResponse.json(result, {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    return handleError(error);
  }
}
