import { NextResponse } from "next/server";

import { createApiError } from "@/lib/api/errors";
import { dashboardQuerySchema } from "@/lib/validation/dashboard";
import { DashboardServiceError } from "@/server/domain/dashboard-errors";
import { AuthError } from "@/server/services/auth.service";
import {
  readSessionTokenFromCookieHeader,
  requireAuthenticatedUser,
} from "@/server/services/authorization.service";
import { getDashboardReport } from "@/server/services/dashboard.service";

export const dynamic = "force-dynamic";

function queryFrom(request: Request) {
  const url = new URL(request.url);
  return {
    from: url.searchParams.get("from") ?? undefined,
    to: url.searchParams.get("to") ?? undefined,
    facilityId: url.searchParams.get("facilityId") ?? undefined,
    districtId: url.searchParams.get("districtId") ?? undefined,
    provinceId: url.searchParams.get("provinceId") ?? undefined,
    disease: url.searchParams.get("disease") ?? undefined,
    alertStatus: url.searchParams.get("alertStatus") ?? undefined,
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
    const parsed = dashboardQuerySchema.safeParse(queryFrom(request));
    if (!parsed.success) {
      return NextResponse.json(createApiError("VALIDATION_ERROR", "Invalid query parameters."), { status: 400 });
    }
    const report = await getDashboardReport(user, parsed.data, meta);
    return NextResponse.json(report, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json(createApiError(error.code, error.message), { status: error.status });
    }
    if (error instanceof DashboardServiceError) {
      return NextResponse.json(createApiError(error.code, error.message), { status: error.status });
    }
    console.error("dashboard route failed unexpectedly");
    return NextResponse.json(createApiError("INTERNAL_ERROR", "Unable to load the dashboard."), { status: 500 });
  }
}
