import { describe, expect, it } from "vitest";

/**
 * Smoke checks that core application modules resolve under Vitest.
 * Full server boot is validated via `next build` / `next start` in Phase 0.
 */
describe("Next.js application modules", () => {
  it("loads the root page module", async () => {
    const page = await import("@/app/page");
    expect(typeof page.default).toBe("function");
  });

  it("loads the health route module", async () => {
    const route = await import("@/app/api/v1/health/route");
    expect(typeof route.GET).toBe("function");
  });
});
