import { NextResponse } from "next/server";

import { createApiError } from "@/lib/api/errors";
import { assistantAskSchema } from "@/lib/validation/assistant";
import { AssistantServiceError } from "@/server/domain/assistant-errors";
import { askAfriCare } from "@/server/services/assistant.service";
import { AuthError } from "@/server/services/auth.service";
import {
  readSessionTokenFromCookieHeader,
  requireAuthenticatedUser,
} from "@/server/services/authorization.service";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const token = readSessionTokenFromCookieHeader(request.headers.get("cookie"));
    const meta = {
      ipAddress: request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null,
      userAgent: request.headers.get("user-agent"),
    };
    const user = await requireAuthenticatedUser(token, meta);
    const body: unknown = await request.json().catch(() => null);
    const parsed = assistantAskSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(createApiError("VALIDATION_ERROR", "The question or the dates are not valid."), { status: 400 });
    }
    const answer = await askAfriCare(user, parsed.data, meta);
    return NextResponse.json(answer, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json(createApiError(error.code, error.message), { status: error.status });
    }
    if (error instanceof AssistantServiceError) {
      return NextResponse.json(createApiError(error.code, error.message, { details: error.details }), { status: error.status });
    }
    console.error("assistant route failed unexpectedly");
    return NextResponse.json(createApiError("INTERNAL_ERROR", "Ask AfriCare could not answer."), { status: 500 });
  }
}
