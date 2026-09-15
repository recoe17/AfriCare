import { describe, expect, it } from "vitest";

import {
  createEncounterSchema,
  listEncountersQuerySchema,
  updateEncounterSchema,
} from "@/lib/validation/encounter";

describe("Phase 3B encounter validation", () => {
  it("accepts a valid create payload", () => {
    const parsed = createEncounterSchema.safeParse({
      facilityId: "11111111-1111-4111-8111-111111111111",
      encounterType: "OUTPATIENT",
      encounterAt: new Date().toISOString(),
      chiefComplaint: "Headache",
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.status).toBe("IN_PROGRESS");
    }
  });

  it("rejects invalid encounter type", () => {
    const parsed = createEncounterSchema.safeParse({
      facilityId: "11111111-1111-4111-8111-111111111111",
      encounterType: "WALK_IN",
      encounterAt: new Date().toISOString(),
    });
    expect(parsed.success).toBe(false);
  });

  it("rejects malformed timestamps", () => {
    const parsed = createEncounterSchema.safeParse({
      facilityId: "11111111-1111-4111-8111-111111111111",
      encounterType: "EMERGENCY",
      encounterAt: "not-a-date",
    });
    expect(parsed.success).toBe(false);
  });

  it("rejects empty update payloads", () => {
    const parsed = updateEncounterSchema.safeParse({});
    expect(parsed.success).toBe(false);
  });

  it("parses list query defaults", () => {
    const parsed = listEncountersQuerySchema.safeParse({});
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.page).toBe(1);
      expect(parsed.data.pageSize).toBe(20);
    }
  });
});
