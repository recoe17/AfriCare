import { NextResponse } from "next/server";

import { createApiError } from "@/lib/api/errors";
import { AuthError } from "@/server/services/auth.service";
import {
  readSessionTokenFromCookieHeader,
  requireAuthenticatedUser,
} from "@/server/services/authorization.service";
import { ResearchLabError, runResearchLabPrediction } from "@/server/research/lab";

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
  if (error instanceof ResearchLabError) {
    return NextResponse.json(createApiError(error.code, error.message, { details: error.details }), { status: error.status });
  }
  return NextResponse.json(createApiError("INTERNAL_ERROR", "Unable to run the research prediction."), { status: 500 });
}

export async function POST(request: Request) {
  try {
    const token = readSessionTokenFromCookieHeader(request.headers.get("cookie"));
    const meta = requestMeta(request);
    const user = await requireAuthenticatedUser(token, meta);
    const body: unknown = await request.json();
    const record = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
    const modelId = typeof record.modelId === "string" ? record.modelId : "";
    const result = await runResearchLabPrediction({
      permissions: user.permissions,
      userId: user.id,
      modelId,
      features: record.features,
    });
    return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return handleError(error);
  }
}
