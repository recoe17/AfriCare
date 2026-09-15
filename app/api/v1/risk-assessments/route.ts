import { NextResponse } from "next/server";

import { createApiError } from "@/lib/api/errors";
import { createRiskAssessmentSchema } from "@/lib/validation/risk-assessment";
import { RiskAssessmentServiceError } from "@/server/domain/risk-assessment-errors";
import { AuthError } from "@/server/services/auth.service";
import {
  readSessionTokenFromCookieHeader,
  requireAuthenticatedUser,
} from "@/server/services/authorization.service";
import { createRiskAssessment } from "@/server/services/risk-assessment.service";

export const dynamic = "force-dynamic";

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
    return NextResponse.json(
      createApiError(error.code, error.message, { details: error.details }),
      { status: error.status },
    );
  }
  console.error("risk assessments route failed unexpectedly");
  return NextResponse.json(
    createApiError("INTERNAL_ERROR", "Unable to process the risk assessment request."),
    { status: 500 },
  );
}

export async function POST(request: Request) {
  try {
    const token = readSessionTokenFromCookieHeader(request.headers.get("cookie"));
    const meta = requestMeta(request);
    const user = await requireAuthenticatedUser(token, meta);
    const body: unknown = await request.json();
    const parsed = createRiskAssessmentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        createApiError("RISK_INVALID_DISEASE_SELECTION", "Invalid risk assessment request.", {
          details: parsed.error.flatten(),
        }),
        { status: 400 },
      );
    }
    // Reject client-supplied prediction fields if nested somehow
    const raw = body as Record<string, unknown>;
    for (const forbidden of [
      "probability",
      "probabilityScore",
      "riskClassification",
      "threshold",
      "features",
      "artifact_path",
      "modelPath",
    ]) {
      if (forbidden in raw) {
        return NextResponse.json(
          createApiError("VALIDATION_ERROR", "Client-supplied prediction fields are not allowed."),
          { status: 400 },
        );
      }
    }

    const result = await createRiskAssessment(user, parsed.data, meta);
    return NextResponse.json(result, {
      status: result.idempotentReplay ? 200 : 201,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    return handleError(error);
  }
}
