import { NextResponse } from "next/server";

import { createApiError } from "@/lib/api/errors";
import { PatientServiceError } from "@/server/domain/patient-errors";
import { AuthError } from "@/server/services/auth.service";
import {
  readSessionTokenFromCookieHeader,
  requireAuthenticatedUser,
} from "@/server/services/authorization.service";
import { getPatientClinicalSummary } from "@/server/services/clinical-summary.service";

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
  if (error instanceof PatientServiceError) {
    return NextResponse.json(createApiError(error.code, error.message), {
      status: error.status,
    });
  }
  console.error("patient clinical-summary route failed unexpectedly");
  return NextResponse.json(
    createApiError("INTERNAL_ERROR", "Unable to load the clinical summary."),
    { status: 500 },
  );
}

/**
 * Aggregated clinical-record summary for a patient.
 * Each subsection is independently permission-scoped via existing module services.
 */
export async function GET(request: Request, context: RouteContext) {
  try {
    const { id: patientId } = await context.params;
    const token = readSessionTokenFromCookieHeader(request.headers.get("cookie"));
    const meta = requestMeta(request);
    const user = await requireAuthenticatedUser(token, meta);
    const summary = await getPatientClinicalSummary(user, patientId, meta);
    return NextResponse.json(
      { summary },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return handleError(error);
  }
}
