import { NextResponse } from "next/server";

import { createApiError } from "@/lib/api/errors";
import { evaluateSurveillanceSchema } from "@/lib/validation/surveillance";
import { SurveillanceServiceError } from "@/server/domain/surveillance-errors";
import { AuthError } from "@/server/services/auth.service";
import {
  readSessionTokenFromCookieHeader,
  requireAuthenticatedUser,
} from "@/server/services/authorization.service";
import { evaluateSurveillance } from "@/server/services/surveillance.service";

export const dynamic = "force-dynamic";

function requestMeta(request: Request) {
  return {
    ipAddress: request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? request.headers.get("x-real-ip"),
    userAgent: request.headers.get("user-agent"),
  };
}

export async function POST(request: Request) {
  try {
    const token = readSessionTokenFromCookieHeader(request.headers.get("cookie"));
    const meta = requestMeta(request);
    const user = await requireAuthenticatedUser(token, meta);
    const parsed = evaluateSurveillanceSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(createApiError("VALIDATION_ERROR", "Invalid evaluation request."), { status: 400 });
    }
    const result = await evaluateSurveillance(user, parsed.data, meta);
    return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json(createApiError(error.code, error.message), { status: error.status });
    }
    if (error instanceof SurveillanceServiceError) {
      return NextResponse.json(createApiError(error.code, error.message), { status: error.status });
    }
    console.error("surveillance evaluation route failed unexpectedly");
    return NextResponse.json(createApiError("INTERNAL_ERROR", "Unable to evaluate surveillance rules."), {
      status: 500,
    });
  }
}
