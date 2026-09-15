import { NextResponse } from "next/server";

import { createApiError } from "@/lib/api/errors";
import { listLaboratoryResultsQuerySchema } from "@/lib/validation/laboratory-result";
import { LaboratoryResultServiceError } from "@/server/domain/laboratory-result-errors";
import { AuthError } from "@/server/services/auth.service";
import {
  readSessionTokenFromCookieHeader,
  requireAuthenticatedUser,
} from "@/server/services/authorization.service";
import { listPatientLaboratoryResults } from "@/server/services/laboratory-result.service";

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
  if (error instanceof LaboratoryResultServiceError) {
    return NextResponse.json(createApiError(error.code, error.message), {
      status: error.status,
    });
  }
  console.error("patient laboratory-results route failed unexpectedly");
  return NextResponse.json(
    createApiError("INTERNAL_ERROR", "Unable to process the laboratory-result request."),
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
    const parsed = listLaboratoryResultsQuerySchema.safeParse({
      page: url.searchParams.get("page") ?? undefined,
      pageSize: url.searchParams.get("pageSize") ?? undefined,
      encounterId: url.searchParams.get("encounterId") ?? undefined,
    });
    if (!parsed.success) {
      return NextResponse.json(
        createApiError("VALIDATION_ERROR", "Invalid query parameters.", {
          details: parsed.error.flatten(),
        }),
        { status: 400 },
      );
    }
    const result = await listPatientLaboratoryResults(
      user,
      patientId,
      parsed.data,
      meta,
    );
    return NextResponse.json(result, {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    return handleError(error);
  }
}
