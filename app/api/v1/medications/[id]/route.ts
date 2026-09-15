import { NextResponse } from "next/server";

import { createApiError } from "@/lib/api/errors";
import { updateMedicationStatusSchema } from "@/lib/validation/medication";
import { MedicationServiceError } from "@/server/domain/medication-errors";
import { AuthError } from "@/server/services/auth.service";
import {
  readSessionTokenFromCookieHeader,
  requireAuthenticatedUser,
} from "@/server/services/authorization.service";
import {
  getMedicationById,
  updateMedicationStatus,
} from "@/server/services/medication.service";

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

function handleError(error: unknown) {
  if (error instanceof AuthError) {
    return NextResponse.json(createApiError(error.code, error.message), {
      status: error.status,
    });
  }
  if (error instanceof MedicationServiceError) {
    return NextResponse.json(createApiError(error.code, error.message), {
      status: error.status,
    });
  }
  console.error("medication [id] route failed unexpectedly");
  return NextResponse.json(
    createApiError("INTERNAL_ERROR", "Unable to process the medication request."),
    { status: 500 },
  );
}

export async function GET(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const token = readSessionTokenFromCookieHeader(request.headers.get("cookie"));
    const meta = requestMeta(request);
    const user = await requireAuthenticatedUser(token, meta);
    const medication = await getMedicationById(user, id, meta);
    return NextResponse.json(
      { medication },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return handleError(error);
  }
}

/** Status-only update. Does not rewrite historical medication content. */
export async function PATCH(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const token = readSessionTokenFromCookieHeader(request.headers.get("cookie"));
    const meta = requestMeta(request);
    const user = await requireAuthenticatedUser(token, meta);
    const body: unknown = await request.json();
    const parsed = updateMedicationStatusSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        createApiError("VALIDATION_ERROR", "Invalid medication status update.", {
          details: parsed.error.flatten(),
        }),
        { status: 400 },
      );
    }
    const medication = await updateMedicationStatus(user, id, parsed.data, meta);
    return NextResponse.json(
      { medication },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return handleError(error);
  }
}
