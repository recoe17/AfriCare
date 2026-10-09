import { NextResponse } from "next/server";

import { createApiError } from "@/lib/api/errors";
import { listSurveillanceAlertsQuerySchema } from "@/lib/validation/surveillance";
import { SurveillanceServiceError } from "@/server/domain/surveillance-errors";
import { AuthError } from "@/server/services/auth.service";
import {
  readSessionTokenFromCookieHeader,
  requireAuthenticatedUser,
} from "@/server/services/authorization.service";
import { listSurveillanceAlertPage } from "@/server/services/surveillance.service";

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
    const parsed = listSurveillanceAlertsQuerySchema.safeParse({
      page: url.searchParams.get("page") ?? undefined,
      pageSize: url.searchParams.get("pageSize") ?? undefined,
      disease: url.searchParams.get("disease") ?? undefined,
      from: url.searchParams.get("from") ?? undefined,
      to: url.searchParams.get("to") ?? undefined,
    });
    if (!parsed.success) {
      return NextResponse.json(createApiError("VALIDATION_ERROR", "Invalid query parameters."), { status: 400 });
    }
    const result = await listSurveillanceAlertPage(user, parsed.data, meta);
    return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json(createApiError(error.code, error.message), { status: error.status });
    }
    if (error instanceof SurveillanceServiceError) {
      return NextResponse.json(createApiError(error.code, error.message), { status: error.status });
    }
    console.error("surveillance alerts route failed unexpectedly");
    return NextResponse.json(createApiError("INTERNAL_ERROR", "Unable to list surveillance alerts."), { status: 500 });
  }
}
