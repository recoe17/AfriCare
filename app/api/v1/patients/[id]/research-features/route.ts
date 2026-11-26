import { NextResponse } from "next/server";

import { createApiError } from "@/lib/api/errors";
import { snapshotFromEnteredValues } from "@/lib/risk/research-coded-snapshot";
import { PatientServiceError } from "@/server/domain/patient-errors";
import { AuthError } from "@/server/services/auth.service";
import {
  readSessionTokenFromCookieHeader,
  requireAuthenticatedUser,
} from "@/server/services/authorization.service";
import { savePatientResearchCodedFeatures } from "@/server/services/patient.service";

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

export async function PUT(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const token = readSessionTokenFromCookieHeader(request.headers.get("cookie"));
    const meta = requestMeta(request);
    const user = await requireAuthenticatedUser(token, meta);
    const body = (await request.json()) as { values?: Record<string, string> };
    const snapshot = snapshotFromEnteredValues(body.values ?? {});
    if (!snapshot) {
      return NextResponse.json(
        createApiError(
          "VALIDATION_ERROR",
          "Every research field must be a number. Missing values are not filled in.",
        ),
        { status: 400 },
      );
    }
    const patient = await savePatientResearchCodedFeatures(user, id, snapshot, meta);
    return NextResponse.json({ patient }, { status: 200, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json(createApiError(error.code, error.message), { status: error.status });
    }
    if (error instanceof PatientServiceError) {
      return NextResponse.json(createApiError(error.code, error.message), { status: error.status });
    }
    console.error("research-features route failed unexpectedly");
    return NextResponse.json(
      createApiError("INTERNAL_ERROR", "Unable to save research fields."),
      { status: 500 },
    );
  }
}
