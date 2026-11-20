import { NextResponse } from "next/server";

import { createApiError } from "@/lib/api/errors";
import { AuthError } from "@/server/services/auth.service";
import {
  readSessionTokenFromCookieHeader,
  requireAuthenticatedUser,
} from "@/server/services/authorization.service";
import { ResearchLabError, runResearchLabPersonScore } from "@/server/research/lab";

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
  return NextResponse.json(createApiError("INTERNAL_ERROR", "Unable to score this person."), { status: 500 });
}

export async function POST(request: Request) {
  try {
    const token = readSessionTokenFromCookieHeader(request.headers.get("cookie"));
    const meta = requestMeta(request);
    const user = await requireAuthenticatedUser(token, meta);
    let featuresByDisease: Parameters<typeof runResearchLabPersonScore>[0]["featuresByDisease"];
    const raw = await request.text();
    if (raw.trim().length > 0) {
      const body: unknown = JSON.parse(raw);
      const record = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
      if (record.featuresByDisease && typeof record.featuresByDisease === "object") {
        featuresByDisease = record.featuresByDisease as NonNullable<typeof featuresByDisease>;
      }
    }
    const result = await runResearchLabPersonScore({
      permissions: user.permissions,
      userId: user.id,
      ...(featuresByDisease ? { featuresByDisease } : {}),
    });
    return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return handleError(error);
  }
}
