import { NextResponse } from "next/server";

import { warmupApplication } from "@/server/services/warmup.service";

export const dynamic = "force-dynamic";
export const preferredRegion = "fra1";

export async function GET() {
  try {
    const body = await warmupApplication();
    return NextResponse.json(body, {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("Warmup failed", error);
    return NextResponse.json(
      { status: "error", service: "africare-web" },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
