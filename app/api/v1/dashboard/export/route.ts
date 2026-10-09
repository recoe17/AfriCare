import { NextResponse } from "next/server";

import { createApiError } from "@/lib/api/errors";
import { dashboardQuerySchema } from "@/lib/validation/dashboard";
import { DashboardServiceError } from "@/server/domain/dashboard-errors";
import { AuthError } from "@/server/services/auth.service";
import {
  readSessionTokenFromCookieHeader,
  requireAuthenticatedUser,
} from "@/server/services/authorization.service";
import { dashboardToCsv, getDashboardReport } from "@/server/services/dashboard.service";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const token = readSessionTokenFromCookieHeader(request.headers.get("cookie"));
    const meta = {
      ipAddress: request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null,
      userAgent: request.headers.get("user-agent"),
    };
    const user = await requireAuthenticatedUser(token, meta);
    const url = new URL(request.url);
    const parsed = dashboardQuerySchema.safeParse({
      from: url.searchParams.get("from") ?? undefined,
      to: url.searchParams.get("to") ?? undefined,
      facilityId: url.searchParams.get("facilityId") ?? undefined,
      districtId: url.searchParams.get("districtId") ?? undefined,
      provinceId: url.searchParams.get("provinceId") ?? undefined,
      disease: url.searchParams.get("disease") ?? undefined,
      alertStatus: url.searchParams.get("alertStatus") ?? undefined,
    });
    if (!parsed.success) {
      return NextResponse.json(createApiError("VALIDATION_ERROR", "Invalid query parameters."), { status: 400 });
    }
    const report = await getDashboardReport(user, parsed.data, meta, "dashboard.export");
    return new NextResponse(dashboardToCsv(report), {
      headers: {
        "Cache-Control": "no-store",
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": "attachment; filename=\"africare-dashboard.csv\"",
      },
    });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json(createApiError(error.code, error.message), { status: error.status });
    }
    if (error instanceof DashboardServiceError) {
      return NextResponse.json(createApiError(error.code, error.message), { status: error.status });
    }
    console.error("dashboard export failed unexpectedly");
    return NextResponse.json(createApiError("INTERNAL_ERROR", "Unable to export the dashboard."), { status: 500 });
  }
}
