import { NextResponse } from "next/server";

import { createApiError } from "@/lib/api/errors";
import { PERMISSIONS } from "@/lib/auth/constants";
import { AuthError } from "@/server/services/auth.service";
import {
  readSessionTokenFromCookieHeader,
  requireAuthenticatedUser,
  requireFacilityAccess,
  requirePermission,
  requirePermissionInFacility,
} from "@/server/services/authorization.service";

export const dynamic = "force-dynamic";

/**
 * Phase 2 demonstration endpoint for RBAC + facility scoping.
 * Does not expose clinical data.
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
    const { searchParams } = new URL(request.url);
    const permissionParam = searchParams.get("permission") ?? PERMISSIONS.AUTH_SESSION_READ;
    const facilityId = searchParams.get("facilityId");

    const permission =
      (Object.values(PERMISSIONS) as string[]).find((p) => p === permissionParam) ?? null;
    if (!permission) {
      return NextResponse.json(createApiError("VALIDATION_ERROR", "Unknown permission."), {
        status: 400,
      });
    }

    if (facilityId) {
      await requirePermissionInFacility(
        user,
        permission as (typeof PERMISSIONS)[keyof typeof PERMISSIONS],
        facilityId,
        meta,
      );
      await requireFacilityAccess(user, facilityId, meta);
    } else {
      await requirePermission(
        user,
        permission as (typeof PERMISSIONS)[keyof typeof PERMISSIONS],
        meta,
      );
    }

    return NextResponse.json(
      {
        ok: true,
        checkedPermission: permission,
        facilityId: facilityId ?? null,
        userId: user.id,
      },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json(createApiError(error.code, error.message), {
        status: error.status,
      });
    }
    console.error("authz demo failed unexpectedly");
    return NextResponse.json(createApiError("INTERNAL_ERROR", "Authorization check failed."), {
      status: 500,
    });
  }
}
