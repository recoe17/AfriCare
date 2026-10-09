import { NextResponse } from "next/server";

import { createApiError } from "@/lib/api/errors";
import { SurveillanceServiceError } from "@/server/domain/surveillance-errors";
import { AuthError } from "@/server/services/auth.service";
import {
  readSessionTokenFromCookieHeader,
  requireAuthenticatedUser,
} from "@/server/services/authorization.service";
import { getSurveillanceAlert } from "@/server/services/surveillance.service";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const token = readSessionTokenFromCookieHeader(request.headers.get("cookie"));
    const user = await requireAuthenticatedUser(token);
    const result = await getSurveillanceAlert(user, id);
    return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json(createApiError(error.code, error.message), { status: error.status });
    }
    if (error instanceof SurveillanceServiceError) {
      return NextResponse.json(createApiError(error.code, error.message), { status: error.status });
    }
    console.error("surveillance alert route failed unexpectedly");
    return NextResponse.json(createApiError("INTERNAL_ERROR", "Unable to load the surveillance alert."), {
      status: 500,
    });
  }
}
