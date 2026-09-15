import { NextResponse } from "next/server";

import { createApiError } from "@/lib/api/errors";
import {
  createLaboratoryResultSchema,
  listLaboratoryResultsQuerySchema,
} from "@/lib/validation/laboratory-result";
import { LaboratoryResultServiceError } from "@/server/domain/laboratory-result-errors";
import { AuthError } from "@/server/services/auth.service";
import {
  readSessionTokenFromCookieHeader,
  requireAuthenticatedUser,
} from "@/server/services/authorization.service";
import {
  createLaboratoryResultForEncounter,
  listEncounterLaboratoryResults,
} from "@/server/services/laboratory-result.service";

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
  console.error("encounter laboratory-results route failed unexpectedly");
  return NextResponse.json(
    createApiError("INTERNAL_ERROR", "Unable to process the laboratory-result request."),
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
    const parsed = listLaboratoryResultsQuerySchema.safeParse({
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
    const result = await listEncounterLaboratoryResults(
      user,
      encounterId,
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

export async function POST(request: Request, context: RouteContext) {
  try {
    const { id: encounterId } = await context.params;
    const token = readSessionTokenFromCookieHeader(request.headers.get("cookie"));
    const meta = requestMeta(request);
    const user = await requireAuthenticatedUser(token, meta);
    const body: unknown = await request.json();
    const parsed = createLaboratoryResultSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        createApiError("VALIDATION_ERROR", "Invalid laboratory-result data.", {
          details: parsed.error.flatten(),
        }),
        { status: 400 },
      );
    }
    const laboratoryResult = await createLaboratoryResultForEncounter(
      user,
      encounterId,
      parsed.data,
      meta,
    );
    return NextResponse.json(
      { laboratoryResult },
      { status: 201, headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return handleError(error);
  }
}
