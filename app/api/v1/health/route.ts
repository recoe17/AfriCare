import { NextResponse } from "next/server";

import { getApplicationHealth } from "@/server/services/health.service";

export const dynamic = "force-dynamic";

export async function GET() {
  const health = getApplicationHealth();

  return NextResponse.json(health, {
    status: 200,
    headers: {
      "Cache-Control": "no-store",
    },
  });
}
