import { NextResponse } from "next/server";

import { createApiError } from "@/lib/api/errors";
import { dataQualityQuerySchema } from "@/lib/validation/data-quality";
import { DataQualityServiceError } from "@/server/domain/data-quality-errors";
import { AuthError } from "@/server/services/auth.service";
import {
  readSessionTokenFromCookieHeader,
  requireAuthenticatedUser,
} from "@/server/services/authorization.service";
import { getDataQualityReport } from "@/server/services/data-quality.service";

export const dynamic = "force-dynamic";

function queryFrom(request: Request) {
  const url = new URL(request.url);
  return {
    category: url.searchParams.get("category") ?? undefined,
    from: url.searchParams.get("from") ?? undefined,
    to: url.searchParams.get("to") ?? undefined,
    facilityId: url.searchParams.get("facilityId") ?? undefined,
    page: url.searchParams.get("page") ?? undefined,
    pageSize: url.searchParams.get("pageSize") ?? undefined,
  };
}

export async function GET(request: Request) {
  try {
    const token = readSessionTokenFromCookieHeader(request.headers.get("cookie"));
    const meta = {
      ipAddress: request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null,
      userAgent: request.headers.get("user-agent"),
    };
    const user = await requireAuthenticatedUser(token, meta);
    const parsed = dataQualityQuerySchema.safeParse(queryFrom(request));
    if (!parsed.success) {
      return NextResponse.json(createApiError("VALIDATION_ERROR", "The review filters are not valid."), { status: 400 });
    }
    const report = await getDataQualityReport(user, parsed.data, meta);
    return NextResponse.json(report, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json(createApiError(error.code, error.message), { status: error.status });
    }
    if (error instanceof DataQualityServiceError) {
      return NextResponse.json(createApiError(error.code, error.message), { status: error.status });
    }
    console.error("data quality route failed unexpectedly");
    return NextResponse.json(createApiError("INTERNAL_ERROR", "The review centre could not be loaded."), { status: 500 });
  }
}
