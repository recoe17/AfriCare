import { NextResponse } from "next/server";

import { createApiError } from "@/lib/api/errors";
import { QUALITY_CATEGORIES, type QualityCategoryId } from "@/lib/data-quality/categories";
import { DataQualityServiceError } from "@/server/domain/data-quality-errors";
import { AuthError } from "@/server/services/auth.service";
import {
  readSessionTokenFromCookieHeader,
  requireAuthenticatedUser,
} from "@/server/services/authorization.service";
import { getDataQualityReview } from "@/server/services/data-quality.service";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ category: string; id: string }> };

function isCategory(value: string): value is QualityCategoryId {
  return value in QUALITY_CATEGORIES;
}

export async function GET(request: Request, context: RouteContext) {
  try {
    const { category, id } = await context.params;
    if (!isCategory(category)) {
      return NextResponse.json(createApiError("VALIDATION_ERROR", "That review category is not available."), { status: 400 });
    }
    const token = readSessionTokenFromCookieHeader(request.headers.get("cookie"));
    const meta = {
      ipAddress: request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null,
      userAgent: request.headers.get("user-agent"),
    };
    const user = await requireAuthenticatedUser(token, meta);
    const review = await getDataQualityReview(user, category, id, meta);
    return NextResponse.json(review, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json(createApiError(error.code, error.message), { status: error.status });
    }
    if (error instanceof DataQualityServiceError) {
      return NextResponse.json(createApiError(error.code, error.message), { status: error.status });
    }
    console.error("data quality review route failed unexpectedly");
    return NextResponse.json(createApiError("INTERNAL_ERROR", "The review could not be loaded."), { status: 500 });
  }
}
