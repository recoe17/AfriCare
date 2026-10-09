import { NextResponse } from "next/server";

import { createApiError } from "@/lib/api/errors";
import { updateSurveillanceCaseSchema } from "@/lib/validation/surveillance";
import { SurveillanceServiceError } from "@/server/domain/surveillance-errors";
import { AuthError } from "@/server/services/auth.service";
import {
  readSessionTokenFromCookieHeader,
  requireAuthenticatedUser,
} from "@/server/services/authorization.service";
import { getSurveillanceCase, updateSurveillanceCase } from "@/server/services/surveillance.service";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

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
    return NextResponse.json(createApiError(error.code, error.message), { status: error.status });
  }
  console.error("surveillance case route failed unexpectedly");
  return NextResponse.json(createApiError("INTERNAL_ERROR", "Unable to process the surveillance request."), {
    status: 500,
  });
}

export async function GET(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const token = readSessionTokenFromCookieHeader(request.headers.get("cookie"));
    const meta = requestMeta(request);
    const user = await requireAuthenticatedUser(token, meta);
    const result = await getSurveillanceCase(user, id, meta);
    return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return handleError(error);
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const token = readSessionTokenFromCookieHeader(request.headers.get("cookie"));
    const meta = requestMeta(request);
    const user = await requireAuthenticatedUser(token, meta);
    const parsed = updateSurveillanceCaseSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(createApiError("VALIDATION_ERROR", "Invalid surveillance case update."), {
        status: 400,
      });
    }
    const result = await updateSurveillanceCase(user, id, parsed.data, meta);
    return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return handleError(error);
  }
}
