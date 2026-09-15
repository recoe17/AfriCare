import { NextResponse } from "next/server";

import { createApiError } from "@/lib/api/errors";
import { listRiskAssessmentsQuerySchema } from "@/lib/validation/risk-assessment";
import { RiskAssessmentServiceError } from "@/server/domain/risk-assessment-errors";
import { AuthError } from "@/server/services/auth.service";
import {
  readSessionTokenFromCookieHeader,
  requireAuthenticatedUser,
} from "@/server/services/authorization.service";
import { listPatientRiskAssessments } from "@/server/services/risk-assessment.service";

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
  console.error("patient risk assessments route failed unexpectedly");
  return NextResponse.json(
    createApiError("INTERNAL_ERROR", "Unable to process the risk assessment request."),
    { status: 500 },
  );
}

export async function GET(request: Request, context: RouteContext) {
  try {
    const { id: patientId } = await context.params;
    const token = readSessionTokenFromCookieHeader(request.headers.get("cookie"));
    const meta = requestMeta(request);
    const user = await requireAuthenticatedUser(token, meta);
    const url = new URL(request.url);
    const parsed = listRiskAssessmentsQuerySchema.safeParse({
      page: url.searchParams.get("page") ?? undefined,
      pageSize: url.searchParams.get("pageSize") ?? undefined,
    });
    if (!parsed.success) {
      return NextResponse.json(
        createApiError("VALIDATION_ERROR", "Invalid query parameters.", {
          details: parsed.error.flatten(),
        }),
        { status: 400 },
      );
    }
    const result = await listPatientRiskAssessments(user, patientId, parsed.data, meta);
    return NextResponse.json(result, {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    return handleError(error);
  }
}
