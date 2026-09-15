import { NextResponse } from "next/server";

import { createApiError } from "@/lib/api/errors";
import {
  createDiagnosisSchema,
  listDiagnosesQuerySchema,
} from "@/lib/validation/diagnosis";
import { DiagnosisServiceError } from "@/server/domain/diagnosis-errors";
import { AuthError } from "@/server/services/auth.service";
import {
  readSessionTokenFromCookieHeader,
  requireAuthenticatedUser,
} from "@/server/services/authorization.service";
import {
  createDiagnosisForEncounter,
  listEncounterDiagnoses,
} from "@/server/services/diagnosis.service";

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
  if (error instanceof DiagnosisServiceError) {
    return NextResponse.json(createApiError(error.code, error.message), {
      status: error.status,
    });
  }
  console.error("encounter diagnoses route failed unexpectedly");
  return NextResponse.json(
    createApiError("INTERNAL_ERROR", "Unable to process the diagnosis request."),
    { status: 500 },
  );
}

export async function GET(request: Request, context: RouteContext) {
  try {
    const { id: encounterId } = await context.params;
    const token = readSessionTokenFromCookieHeader(request.headers.get("cookie"));
    const meta = requestMeta(request);
    const user = await requireAuthenticatedUser(token, meta);
    const url = new URL(request.url);
    const parsed = listDiagnosesQuerySchema.safeParse({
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
    const result = await listEncounterDiagnoses(user, encounterId, parsed.data, meta);
    return NextResponse.json(result, {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(request: Request, context: RouteContext) {
  try {
    const { id: encounterId } = await context.params;
    const token = readSessionTokenFromCookieHeader(request.headers.get("cookie"));
    const meta = requestMeta(request);
    const user = await requireAuthenticatedUser(token, meta);
    const body: unknown = await request.json();
    const parsed = createDiagnosisSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        createApiError("VALIDATION_ERROR", "Invalid diagnosis data.", {
          details: parsed.error.flatten(),
        }),
        { status: 400 },
      );
    }
    const diagnosis = await createDiagnosisForEncounter(
      user,
      encounterId,
      parsed.data,
      meta,
    );
    return NextResponse.json(
      { diagnosis },
      { status: 201, headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return handleError(error);
  }
}
