import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { POST as createCaseRoute, GET as listCasesRoute } from "@/app/api/v1/surveillance/cases/route";
import { GET as listAlertsRoute } from "@/app/api/v1/surveillance/alerts/route";
import { POST as reviewAlertRoute } from "@/app/api/v1/surveillance/alerts/[id]/review/route";
import { POST as evaluateRoute } from "@/app/api/v1/surveillance/evaluations/route";
import { SESSION_COOKIE_NAME, PERMISSIONS } from "@/lib/auth/constants";
import { hashPassword } from "@/lib/auth/password";
import { createSessionToken } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

import {
  isEligibleSurveillanceCase,
  observationWindow,
  PROVISIONAL_RULES,
  signalKey,
  thresholdReached,
} from "@/lib/surveillance/rules";

describe("Phase 5 surveillance rules", () => {
  it("keeps separate provisional cholera and typhoid windows", () => {
    const cholera = PROVISIONAL_RULES.filter((rule) => rule.disease === "CHOLERA");
    const typhoid = PROVISIONAL_RULES.filter((rule) => rule.disease === "TYPHOID");
    expect(cholera.every((rule) => rule.windowDays === 7)).toBe(true);
    expect(typhoid.every((rule) => rule.windowDays === 14)).toBe(true);
    expect(cholera.find((rule) => rule.geoLevel === "PROVINCE")).toMatchObject({
      threshold: 15,
      alertLevel: "HIGH",
    });
    expect(PROVISIONAL_RULES.every((rule) => rule.provisional)).toBe(true);
  });

  it("uses an inclusive observation window and a threshold boundary", () => {
    const window = observationWindow(new Date("2026-10-09T00:00:00.000Z"), 7);
    expect(window.end.toISOString().slice(0, 10)).toBe("2026-10-09");
    expect(window.start.toISOString().slice(0, 10)).toBe("2026-10-03");
    expect(thresholdReached(4, 5)).toBe(false);
    expect(thresholdReached(5, 5)).toBe(true);
    expect(thresholdReached(14, 15)).toBe(false);
    expect(thresholdReached(15, 15)).toBe(true);
  });

  it("excludes discarded cases and builds a stable signal key", () => {
    expect(isEligibleSurveillanceCase({ caseClassification: "SUSPECTED" })).toBe(true);
    expect(isEligibleSurveillanceCase({ caseClassification: "DISCARDED" })).toBe(false);
    expect(isEligibleSurveillanceCase({ caseClassification: "CONFIRMED", deletedAt: new Date() })).toBe(false);
    const key = signalKey({
      ruleId: "CHOLERA-DISTRICT-7D",
      disease: "CHOLERA",
      geoLevel: "DISTRICT",
      areaId: "district-1",
      windowStart: "2026-10-03",
      windowEnd: "2026-10-09",
      threshold: 5,
    });
    expect(key).toBe(
      signalKey({
        ruleId: "CHOLERA-DISTRICT-7D",
        disease: "CHOLERA",
        geoLevel: "DISTRICT",
        areaId: "district-1",
        windowStart: "2026-10-03",
        windowEnd: "2026-10-09",
        threshold: 5,
      }),
    );
  });
});

const runDb = process.env.RUN_DB_TESTS === "1" || process.env.DATABASE_URL?.includes("localhost");

describe.skipIf(!runDb)("Phase 5 surveillance API (database)", () => {
  const email = "phase5.officer@africare.local";
  const outsiderEmail = "phase5.outsider@africare.local";
  const readerEmail = "phase5.reader@africare.local";
  let token = "";
  let outsiderToken = "";
  let readerToken = "";
  let userId = "";
  let facilityId = "";
  let otherFacilityId = "";
  let provinceId = "";
  let districtId = "";

  beforeAll(async () => {
    const province = await prisma.province.upsert({
      where: { code: "P5" },
      update: {},
      create: { code: "P5", name: "Phase5 Province" },
    });
    const otherProvince = await prisma.province.upsert({
      where: { code: "P5B" },
      update: {},
      create: { code: "P5B", name: "Phase5 Other Province" },
    });
    const district = await prisma.district.upsert({
      where: { provinceId_code: { provinceId: province.id, code: "P5-D" } },
      update: {},
      create: { provinceId: province.id, code: "P5-D", name: "Phase5 District" },
    });
    const otherDistrict = await prisma.district.upsert({
      where: { provinceId_code: { provinceId: otherProvince.id, code: "P5-D2" } },
      update: {},
      create: { provinceId: otherProvince.id, code: "P5-D2", name: "Phase5 Other District" },
    });
    const facility = await prisma.facility.upsert({
      where: { code: "P5-FAC" },
      update: {},
      create: { districtId: district.id, code: "P5-FAC", name: "Phase5 Facility" },
    });
    const other = await prisma.facility.upsert({
      where: { code: "P5-FAC-B" },
      update: {},
      create: { districtId: otherDistrict.id, code: "P5-FAC-B", name: "Phase5 Other Facility" },
    });
    facilityId = facility.id;
    otherFacilityId = other.id;
    provinceId = province.id;
    districtId = district.id;
    const role = await prisma.role.upsert({
      where: { code: "PHASE5_OFFICER" },
      update: {},
      create: { code: "PHASE5_OFFICER", name: "Phase5 Officer", isSystem: true },
    });
    const readerRole = await prisma.role.upsert({
      where: { code: "PHASE5_READER" },
      update: {},
      create: { code: "PHASE5_READER", name: "Phase5 Reader", isSystem: true },
    });
    for (const code of [PERMISSIONS.SURVEILLANCE_READ, PERMISSIONS.SURVEILLANCE_CREATE, PERMISSIONS.AUTH_SESSION_READ]) {
      const permission = await prisma.permission.upsert({
        where: { code },
        update: {},
        create: { code, name: code },
      });
      await prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId: role.id, permissionId: permission.id } },
        update: {},
        create: { roleId: role.id, permissionId: permission.id },
      });
    }
    for (const code of [PERMISSIONS.SURVEILLANCE_READ, PERMISSIONS.AUTH_SESSION_READ]) {
      const permission = await prisma.permission.upsert({
        where: { code },
        update: {},
        create: { code, name: code },
      });
      await prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId: readerRole.id, permissionId: permission.id } },
        update: {},
        create: { roleId: readerRole.id, permissionId: permission.id },
      });
    }
    const passwordHash = await hashPassword("AfriCare-Phase5-Test-Password!");
    const user = await prisma.user.upsert({
      where: { email },
      update: { passwordHash, status: "ACTIVE" },
      create: { email, passwordHash, firstName: "Phase5", lastName: "Officer", status: "ACTIVE" },
    });
    const outsider = await prisma.user.upsert({
      where: { email: outsiderEmail },
      update: { passwordHash, status: "ACTIVE" },
      create: { email: outsiderEmail, passwordHash, firstName: "Phase5", lastName: "Outsider", status: "ACTIVE" },
    });
    const reader = await prisma.user.upsert({
      where: { email: readerEmail },
      update: { passwordHash, status: "ACTIVE" },
      create: { email: readerEmail, passwordHash, firstName: "Phase5", lastName: "Reader", status: "ACTIVE" },
    });
    userId = user.id;
    for (const person of [user, outsider]) {
      await prisma.userRole.upsert({
        where: { userId_roleId: { userId: person.id, roleId: role.id } },
        update: {},
        create: { userId: person.id, roleId: role.id },
      });
    }
    await prisma.userRole.upsert({
      where: { userId_roleId: { userId: reader.id, roleId: readerRole.id } },
      update: {},
      create: { userId: reader.id, roleId: readerRole.id },
    });
    await prisma.userFacility.upsert({
      where: { userId_facilityId: { userId: user.id, facilityId } },
      update: {},
      create: { userId: user.id, facilityId },
    });
    await prisma.userFacility.upsert({
      where: { userId_facilityId: { userId: reader.id, facilityId } },
      update: {},
      create: { userId: reader.id, facilityId },
    });
    await prisma.userFacility.upsert({
      where: { userId_facilityId: { userId: outsider.id, facilityId: otherFacilityId } },
      update: {},
      create: { userId: outsider.id, facilityId: otherFacilityId },
    });
    token = await createSessionToken({ sub: user.id, email: user.email });
    outsiderToken = await createSessionToken({ sub: outsider.id, email: outsider.email });
    readerToken = await createSessionToken({ sub: reader.id, email: reader.email });
  }, 60_000);

  afterAll(async () => {
    await prisma.surveillanceAlert.deleteMany({
      where: {
        OR: [{ district: { code: { in: ["P5-D", "P5-D2"] } } }, { province: { code: { in: ["P5", "P5B"] } } }],
      },
    });
    await prisma.surveillanceCase.deleteMany({ where: { facility: { code: { in: ["P5-FAC", "P5-FAC-B"] } } } });
  });

  function cookie(value: string) {
    return `${SESSION_COOKIE_NAME}=${value}`;
  }

  function postCase(session: string, body: Record<string, unknown>) {
    return createCaseRoute(
      new Request("http://localhost/api/v1/surveillance/cases", {
        method: "POST",
        headers: { "content-type": "application/json", cookie: cookie(session) },
        body: JSON.stringify(body),
      }),
    );
  }

  function evaluate(session: string, body: Record<string, unknown>) {
    return evaluateRoute(
      new Request("http://localhost/api/v1/surveillance/evaluations", {
        method: "POST",
        headers: { "content-type": "application/json", cookie: cookie(session) },
        body: JSON.stringify(body),
      }),
    );
  }

  function review(session: string, alertId: string, action: string) {
    return reviewAlertRoute(
      new Request(`http://localhost/api/v1/surveillance/alerts/${alertId}/review`, {
        method: "POST",
        headers: { "content-type": "application/json", cookie: cookie(session) },
        body: JSON.stringify({ action }),
      }),
      { params: Promise.resolve({ id: alertId }) },
    );
  }

  async function clearPhase5Records() {
    await prisma.surveillanceAlert.deleteMany({
      where: {
        OR: [{ district: { code: { in: ["P5-D", "P5-D2"] } } }, { province: { code: { in: ["P5", "P5B"] } } }],
      },
    });
    await prisma.surveillanceCase.deleteMany({ where: { facility: { code: { in: ["P5-FAC", "P5-FAC-B"] } } } });
  }

  it("rejects unauthenticated, invalid, and out-of-scope case creation", async () => {
    const anonymous = await postCase("", { disease: "CHOLERA", facilityId, reportDate: "2026-10-01" });
    expect(anonymous.status).toBe(401);
    const invalid = await postCase(token, { disease: "MALARIA", facilityId, reportDate: "2026-10-01" });
    expect(invalid.status).toBe(400);
    const future = await postCase(token, { disease: "CHOLERA", facilityId, reportDate: "2999-01-01" });
    expect(future.status).toBe(400);
    const outsider = await postCase(outsiderToken, { disease: "CHOLERA", facilityId, reportDate: "2026-10-01" });
    expect(outsider.status).toBe(404);
  });

  it("records eligible cholera cases, snapshots geography, and does not alert below the threshold", async () => {
    await clearPhase5Records();
    for (let index = 0; index < 4; index += 1) {
      const response = await postCase(token, {
        disease: "CHOLERA",
        facilityId,
        reportDate: "2026-10-08",
        notes: `synthetic phase5 fixture ${index}`,
      });
      expect(response.status).toBe(201);
      const body = (await response.json()) as { case: { districtId: string; provinceId: string } };
      expect(body.case.districtId).toBeTruthy();
      expect(body.case.provinceId).toBeTruthy();
    }
    const evaluation = await evaluate(token, { asOf: "2026-10-09", disease: "CHOLERA" });
    const body = (await evaluation.json()) as { results: Array<{ triggered: boolean; geoLevel: string }> };
    expect(evaluation.status).toBe(200);
    expect(body.results.find((item) => item.geoLevel === "DISTRICT")?.triggered).toBe(false);
    expect(body.results.find((item) => item.geoLevel === "PROVINCE")?.triggered).toBe(false);
  });

  it("alerts at the district threshold, ignores a repeat, and hides the case from another area", async () => {
    const fifth = await postCase(token, { disease: "CHOLERA", facilityId, reportDate: "2026-10-09" });
    expect(fifth.status).toBe(201);
    const first = await evaluate(token, { asOf: "2026-10-09", disease: "CHOLERA" });
    const firstBody = (await first.json()) as {
      results: Array<{ triggered: boolean; duplicate?: boolean; alert: { id: string } | null; geoLevel: string }>;
    };
    const signal = firstBody.results.find((item) => item.geoLevel === "DISTRICT" && item.triggered);
    expect(signal?.alert?.id).toBeTruthy();
    const second = await evaluate(token, { asOf: "2026-10-09", disease: "CHOLERA" });
    const secondBody = (await second.json()) as {
      results: Array<{ duplicate?: boolean; alert: { id: string } | null; geoLevel: string }>;
    };
    const repeat = secondBody.results.find((item) => item.geoLevel === "DISTRICT");
    expect(repeat?.duplicate).toBe(true);
    expect(repeat?.alert?.id).toBe(signal?.alert?.id);
    const hidden = await listCasesRoute(
      new Request("http://localhost/api/v1/surveillance/cases?disease=CHOLERA", {
        headers: { cookie: cookie(outsiderToken) },
      }),
    );
    const hiddenBody = (await hidden.json()) as { items: Array<{ facilityId: string }> };
    expect(hiddenBody.items.some((item) => item.facilityId === facilityId)).toBe(false);
    const audit = await prisma.auditLog.findFirst({
      where: { actorUserId: userId, action: "surveillance_alert.generate" },
    });
    expect(audit?.outcome).toBe("SUCCESS");
  });

  it("acknowledges, resolves, and audits alert reviews while rejecting unauthorized actions", async () => {
    await clearPhase5Records();
    for (let index = 0; index < 5; index += 1) {
      await postCase(token, { disease: "CHOLERA", facilityId, reportDate: "2026-10-08" });
    }
    const created = await evaluate(token, { asOf: "2026-10-09", disease: "CHOLERA" });
    const createdBody = (await created.json()) as {
      results: Array<{ geoLevel: string; alert: { id: string; status: string } | null }>;
    };
    const alertId = createdBody.results.find((item) => item.geoLevel === "DISTRICT")?.alert?.id;
    expect(alertId).toBeTruthy();

    const invalid = await review(token, alertId!, "DELETE");
    expect(invalid.status).toBe(400);
    const unchanged = await prisma.surveillanceAlert.findUnique({ where: { id: alertId! } });
    expect(unchanged?.status).toBe("ACTIVE");
    expect(unchanged?.resolvedAt).toBeNull();

    const outsiderReview = await review(outsiderToken, alertId!, "ACKNOWLEDGE");
    expect(outsiderReview.status).toBe(404);

    const readerReview = await review(readerToken, alertId!, "ACKNOWLEDGE");
    expect(readerReview.status).toBe(403);

    const acknowledged = await review(token, alertId!, "ACKNOWLEDGE");
    expect(acknowledged.status).toBe(200);
    const ackBody = (await acknowledged.json()) as {
      alert: { status: string; acknowledgedAt: string | null; resolvedAt: string | null };
    };
    expect(ackBody.alert.status).toBe("ACKNOWLEDGED");
    expect(ackBody.alert.acknowledgedAt).toBeTruthy();
    expect(ackBody.alert.resolvedAt).toBeNull();
    const ackAudit = await prisma.auditLog.findFirst({
      where: { actorUserId: userId, action: "surveillance_alert.review", entityId: alertId! },
      orderBy: { occurredAt: "desc" },
    });
    expect(ackAudit?.metadata).toMatchObject({ action: "ACKNOWLEDGE", status: "ACKNOWLEDGED" });

    const resolved = await review(token, alertId!, "RESOLVE");
    expect(resolved.status).toBe(200);
    const resolvedBody = (await resolved.json()) as {
      alert: { status: string; resolvedAt: string | null };
    };
    expect(resolvedBody.alert.status).toBe("RESOLVED");
    expect(resolvedBody.alert.resolvedAt).toBeTruthy();
  });

  it("dismisses an active alert and creates a new alert on later identical evaluation", async () => {
    await clearPhase5Records();
    for (let index = 0; index < 5; index += 1) {
      await postCase(token, { disease: "CHOLERA", facilityId, reportDate: "2026-10-08" });
    }
    const firstEval = await evaluate(token, { asOf: "2026-10-09", disease: "CHOLERA" });
    const firstBody = (await firstEval.json()) as {
      results: Array<{ geoLevel: string; alert: { id: string } | null; duplicate?: boolean }>;
    };
    const firstId = firstBody.results.find((item) => item.geoLevel === "DISTRICT")?.alert?.id;
    expect(firstId).toBeTruthy();

    const dismissed = await review(token, firstId!, "DISMISS");
    expect(dismissed.status).toBe(200);
    const dismissedBody = (await dismissed.json()) as {
      alert: { status: string; resolvedAt: string | null };
    };
    expect(dismissedBody.alert.status).toBe("DISMISSED");
    expect(dismissedBody.alert.resolvedAt).toBeTruthy();

    const activeBefore = await prisma.surveillanceAlert.count({
      where: { id: firstId!, status: { in: ["ACTIVE", "ACKNOWLEDGED"] } },
    });
    expect(activeBefore).toBe(0);

    const secondEval = await evaluate(token, { asOf: "2026-10-09", disease: "CHOLERA" });
    const secondBody = (await secondEval.json()) as {
      results: Array<{ geoLevel: string; alert: { id: string; status: string } | null; duplicate?: boolean }>;
    };
    const district = secondBody.results.find((item) => item.geoLevel === "DISTRICT");
    expect(district?.duplicate).toBeFalsy();
    expect(district?.alert?.id).toBeTruthy();
    expect(district?.alert?.id).not.toBe(firstId);
    expect(district?.alert?.status).toBe("ACTIVE");

    const thirdEval = await evaluate(token, { asOf: "2026-10-09", disease: "CHOLERA" });
    const thirdBody = (await thirdEval.json()) as {
      results: Array<{ geoLevel: string; alert: { id: string } | null; duplicate?: boolean }>;
    };
    const repeat = thirdBody.results.find((item) => item.geoLevel === "DISTRICT");
    expect(repeat?.duplicate).toBe(true);
    expect(repeat?.alert?.id).toBe(district?.alert?.id);

    const activeCount = await prisma.surveillanceAlert.count({
      where: {
        disease: "CHOLERA",
        geoLevel: "DISTRICT",
        districtId,
        status: "ACTIVE",
      },
    });
    expect(activeCount).toBe(1);
  });

  it("triggers a province HIGH alert at the existing threshold and not below it", async () => {
    await clearPhase5Records();
    for (let index = 0; index < 14; index += 1) {
      const response = await postCase(token, {
        disease: "CHOLERA",
        facilityId,
        reportDate: "2026-10-07",
        notes: `province below ${index}`,
      });
      expect(response.status).toBe(201);
    }
    const below = await evaluate(token, { asOf: "2026-10-09", disease: "CHOLERA" });
    const belowBody = (await below.json()) as {
      results: Array<{ geoLevel: string; triggered: boolean; observedCaseCount: number; threshold: number }>;
    };
    const provinceBelow = belowBody.results.find((item) => item.geoLevel === "PROVINCE");
    expect(provinceBelow?.triggered).toBe(false);
    expect(provinceBelow?.observedCaseCount).toBe(14);
    expect(provinceBelow?.threshold).toBe(15);

    await postCase(token, { disease: "CHOLERA", facilityId, reportDate: "2026-10-09", notes: "province at threshold" });
    const at = await evaluate(token, { asOf: "2026-10-09", disease: "CHOLERA" });
    const atBody = (await at.json()) as {
      results: Array<{
        geoLevel: string;
        triggered: boolean;
        observedCaseCount: number;
        alert: { alertLevel: string; thresholdValue: number; status: string } | null;
      }>;
    };
    const provinceAt = atBody.results.find((item) => item.geoLevel === "PROVINCE");
    expect(provinceAt?.triggered).toBe(true);
    expect(provinceAt?.observedCaseCount).toBe(15);
    expect(provinceAt?.alert?.alertLevel).toBe("HIGH");
    expect(provinceAt?.alert?.thresholdValue).toBe(15);
    expect(provinceAt?.alert?.status).toBe("ACTIVE");
    expect(provinceId).toBeTruthy();
  });

  it("filters cases by reportDate and alerts by detectedAt", async () => {
    await clearPhase5Records();
    await postCase(token, { disease: "CHOLERA", facilityId, reportDate: "2026-06-15", notes: "june case" });
    await postCase(token, { disease: "CHOLERA", facilityId, reportDate: "2026-10-08", notes: "october case" });
    for (let index = 0; index < 5; index += 1) {
      await postCase(token, { disease: "CHOLERA", facilityId, reportDate: "2026-10-08" });
    }
    await evaluate(token, { asOf: "2026-10-09", disease: "CHOLERA" });

    const juneCases = await listCasesRoute(
      new Request("http://localhost/api/v1/surveillance/cases?from=2026-06-01&to=2026-06-30", {
        headers: { cookie: cookie(token) },
      }),
    );
    const juneCaseBody = (await juneCases.json()) as { items: Array<{ reportDate: string }> };
    expect(juneCases.status).toBe(200);
    expect(juneCaseBody.items.every((item) => item.reportDate.startsWith("2026-06"))).toBe(true);
    expect(juneCaseBody.items.length).toBeGreaterThanOrEqual(1);

    const juneAlerts = await listAlertsRoute(
      new Request("http://localhost/api/v1/surveillance/alerts?from=2026-06-01&to=2026-06-30", {
        headers: { cookie: cookie(token) },
      }),
    );
    const juneAlertBody = (await juneAlerts.json()) as { items: Array<{ id: string }> };
    expect(juneAlerts.status).toBe(200);
    expect(juneAlertBody.items).toEqual([]);

    const today = new Date().toISOString().slice(0, 10);
    const recentAlerts = await listAlertsRoute(
      new Request(`http://localhost/api/v1/surveillance/alerts?from=${today}&to=${today}`, {
        headers: { cookie: cookie(token) },
      }),
    );
    const recentAlertBody = (await recentAlerts.json()) as { items: Array<{ id: string; detectedAt: string }> };
    expect(recentAlerts.status).toBe(200);
    expect(recentAlertBody.items.length).toBeGreaterThanOrEqual(1);
    expect(recentAlertBody.items.every((item) => item.detectedAt.slice(0, 10) === today)).toBe(true);

    const invalidRange = await listAlertsRoute(
      new Request("http://localhost/api/v1/surveillance/alerts?from=2026-10-10&to=2026-10-01", {
        headers: { cookie: cookie(token) },
      }),
    );
    expect(invalidRange.status).toBe(400);
  });
});
