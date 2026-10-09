import { NextResponse } from "next/server";

import { createApiError } from "@/lib/api/errors";
import {
  createSurveillanceCaseSchema,
  listSurveillanceCasesQuerySchema,
} from "@/lib/validation/surveillance";
import { SurveillanceServiceError } from "@/server/domain/surveillance-errors";
import { AuthError } from "@/server/services/auth.service";
import {
  readSessionTokenFromCookieHeader,
  requireAuthenticatedUser,
} from "@/server/services/authorization.service";
import {
  createSurveillanceCase,
  listSurveillanceCasePage,
} from "@/server/services/surveillance.service";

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
  if (error instanceof SurveillanceServiceError) {
    return NextResponse.json(createApiError(error.code, error.message, { details: error.details }), {
      status: error.status,
    });
  }
  console.error("surveillance cases route failed unexpectedly");
  return NextResponse.json(createApiError("INTERNAL_ERROR", "Unable to process the surveillance request."), {
    status: 500,
  });
}

export async function GET(request: Request) {
  try {
    const token = readSessionTokenFromCookieHeader(request.headers.get("cookie"));
    const meta = requestMeta(request);
    const user = await requireAuthenticatedUser(token, meta);
    const url = new URL(request.url);
    const parsed = listSurveillanceCasesQuerySchema.safeParse({
      page: url.searchParams.get("page") ?? undefined,
      pageSize: url.searchParams.get("pageSize") ?? undefined,
      disease: url.searchParams.get("disease") ?? undefined,
      status: url.searchParams.get("status") ?? undefined,
      facilityId: url.searchParams.get("facilityId") ?? undefined,
      districtId: url.searchParams.get("districtId") ?? undefined,
      provinceId: url.searchParams.get("provinceId") ?? undefined,
      from: url.searchParams.get("from") ?? undefined,
      to: url.searchParams.get("to") ?? undefined,
    });
    if (!parsed.success) {
      return NextResponse.json(createApiError("VALIDATION_ERROR", "Invalid query parameters."), { status: 400 });
    }
    const result = await listSurveillanceCasePage(user, parsed.data, meta);
    return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(request: Request) {
  try {
    const token = readSessionTokenFromCookieHeader(request.headers.get("cookie"));
    const meta = requestMeta(request);
    const user = await requireAuthenticatedUser(token, meta);
    const body: unknown = await request.json();
    const parsed = createSurveillanceCaseSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(createApiError("VALIDATION_ERROR", "Invalid surveillance case."), { status: 400 });
    }
    const result = await createSurveillanceCase(user, parsed.data, meta);
    return NextResponse.json(result, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return handleError(error);
  }
}
