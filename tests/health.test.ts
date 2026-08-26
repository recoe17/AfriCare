import { describe, expect, it } from "vitest";

import { GET } from "@/app/api/v1/health/route";
import { getApplicationHealth } from "@/server/services/health.service";
import { healthResponseSchema } from "@/lib/validation/health";

describe("application health service", () => {
  it("returns a valid health payload", () => {
    const health = getApplicationHealth();
    const parsed = healthResponseSchema.safeParse(health);
    expect(parsed.success).toBe(true);
    expect(health.status).toBe("ok");
    expect(health.service).toBe("africare-web");
  });
});

describe("GET /api/v1/health", () => {
  it("returns HTTP 200 with ok status", async () => {
    const response = await GET();
    expect(response.status).toBe(200);

    const body = await response.json();
    expect(body.status).toBe("ok");
    expect(body.service).toBe("africare-web");
    expect(typeof body.version).toBe("string");
    expect(typeof body.timestamp).toBe("string");
  });
});
