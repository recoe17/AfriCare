import { NextResponse } from "next/server";

import { createApiError } from "@/lib/api/errors";
import { reviewAlertSchema } from "@/lib/validation/surveillance";
import { SurveillanceServiceError } from "@/server/domain/surveillance-errors";
import { AuthError } from "@/server/services/auth.service";
import {
  readSessionTokenFromCookieHeader,
  requireAuthenticatedUser,
} from "@/server/services/authorization.service";
import { reviewSurveillanceAlert } from "@/server/services/surveillance.service";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const token = readSessionTokenFromCookieHeader(request.headers.get("cookie"));
    const meta = {
      ipAddress: request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null,
      userAgent: request.headers.get("user-agent"),
    };
    const user = await requireAuthenticatedUser(token, meta);
    const parsed = reviewAlertSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(createApiError("VALIDATION_ERROR", "Invalid alert review."), { status: 400 });
    }
    const result = await reviewSurveillanceAlert(user, id, parsed.data, meta);
    return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json(createApiError(error.code, error.message), { status: error.status });
    }
    if (error instanceof SurveillanceServiceError) {
      return NextResponse.json(createApiError(error.code, error.message), { status: error.status });
    }
    console.error("surveillance alert review route failed unexpectedly");
    return NextResponse.json(createApiError("INTERNAL_ERROR", "Unable to review the surveillance alert."), {
      status: 500,
    });
  }
}
