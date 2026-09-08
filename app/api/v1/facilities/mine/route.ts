import { NextResponse } from "next/server";

import { createApiError } from "@/lib/api/errors";
import { AuthError } from "@/server/services/auth.service";
import {
  readSessionTokenFromCookieHeader,
  requireAuthenticatedUser,
  requirePermission,
  userHasPermission,
} from "@/server/services/authorization.service";
import { PERMISSIONS } from "@/lib/auth/constants";

export const dynamic = "force-dynamic";

/**
 * Returns facilities the current user may register patients against.
 */
export async function GET(request: Request) {
  try {
    const token = readSessionTokenFromCookieHeader(request.headers.get("cookie"));
    const meta = {
      ipAddress:
        request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
        request.headers.get("x-real-ip"),
      userAgent: request.headers.get("user-agent"),
    };
    const user = await requireAuthenticatedUser(token, meta);
    const canListFacilities =
      userHasPermission(user, PERMISSIONS.PATIENT_READ) ||
      userHasPermission(user, PERMISSIONS.ENCOUNTER_READ) ||
      userHasPermission(user, PERMISSIONS.ENCOUNTER_CREATE);
    if (!canListFacilities) {
      await requirePermission(user, PERMISSIONS.PATIENT_READ, meta);
    }
    return NextResponse.json(
      {
        facilities: user.facilities.map((f) => ({
          id: f.id,
          code: f.code,
          name: f.name,
          isPrimary: f.isPrimary,
        })),
        primaryFacilityId: user.primaryFacility?.id ?? null,
      },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json(createApiError(error.code, error.message), {
        status: error.status,
      });
    }
    return NextResponse.json(
      createApiError("INTERNAL_ERROR", "Unable to load facilities."),
      { status: 500 },
    );
  }
}
