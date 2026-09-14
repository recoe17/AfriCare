import { NextResponse } from "next/server";

import { createApiError } from "@/lib/api/errors";
import { createIdentifierSchema } from "@/lib/validation/patient";
import { PatientServiceError } from "@/server/domain/patient-errors";
import { AuthError } from "@/server/services/auth.service";
import {
  readSessionTokenFromCookieHeader,
  requireAuthenticatedUser,
} from "@/server/services/authorization.service";
import { createPatientIdentifier } from "@/server/services/patient.service";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

function requestMeta(request: Request) {
  return {
    ipAddress:
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
      request.headers.get("x-real-ip"),
    userAgent: request.headers.get("user-agent"),
  };
}

export async function POST(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const token = readSessionTokenFromCookieHeader(request.headers.get("cookie"));
    const meta = requestMeta(request);
    const user = await requireAuthenticatedUser(token, meta);
    const body: unknown = await request.json();
    const parsed = createIdentifierSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        createApiError("VALIDATION_ERROR", "Invalid identifier data.", {
          details: parsed.error.flatten(),
        }),
        { status: 400 },
      );
    }
    const identifier = await createPatientIdentifier(user, id, parsed.data, meta);
    return NextResponse.json(
      { identifier },
      { status: 201, headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json(createApiError(error.code, error.message), {
        status: error.status,
      });
    }
    if (error instanceof PatientServiceError) {
      return NextResponse.json(createApiError(error.code, error.message), {
        status: error.status,
      });
    }
    console.error("patient identifier create failed unexpectedly");
    return NextResponse.json(
      createApiError("INTERNAL_ERROR", "Unable to create the identifier."),
      { status: 500 },
    );
  }
}
