import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { UserStatus } from "@prisma/client";

import { SESSION_COOKIE_NAME } from "@/lib/auth/constants";
import { PERMISSIONS } from "@/lib/auth/constants";
import { hashPassword } from "@/lib/auth/password";
import { createSessionToken } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { POST as loginPost } from "@/app/api/v1/auth/login/route";
import { POST as logoutPost } from "@/app/api/v1/auth/logout/route";
import { GET as meGet } from "@/app/api/v1/auth/me/route";
import { GET as authzGet } from "@/app/api/v1/authz/check/route";

const runDb = process.env.RUN_DB_TESTS === "1" || process.env.DATABASE_URL?.includes("localhost");

const password = "AfriCare-Phase2-Test-Password!";
const email = "phase2.tester@africare.local";

describe.runIf(runDb)("Phase 2 auth API (database)", () => {
  let userId = "";
  let facilityA = "";
  let facilityB = "";
  let roleId = "";

  beforeAll(async () => {
    if (!process.env.AUTH_SECRET || process.env.AUTH_SECRET.length < 32) {
      process.env.AUTH_SECRET = "phase2-test-auth-secret-value-32chars-min";
    }

    const province = await prisma.province.upsert({
      where: { code: "TST" },
      update: {},
      create: { code: "TST", name: "Test Province" },
    });
    const district = await prisma.district.upsert({
      where: { provinceId_code: { provinceId: province.id, code: "TST-D" } },
      update: {},
      create: { provinceId: province.id, code: "TST-D", name: "Test District" },
    });
    const facA = await prisma.facility.upsert({
      where: { code: "TST-FAC-A" },
      update: {},
      create: { districtId: district.id, code: "TST-FAC-A", name: "Test Facility A" },
    });
    const facB = await prisma.facility.upsert({
      where: { code: "TST-FAC-B" },
      update: {},
      create: { districtId: district.id, code: "TST-FAC-B", name: "Test Facility B" },
    });
    facilityA = facA.id;
    facilityB = facB.id;

    const role = await prisma.role.upsert({
      where: { code: "PHASE2_TEST_ROLE" },
      update: {},
      create: { code: "PHASE2_TEST_ROLE", name: "Phase 2 Test Role", isSystem: true },
    });
    roleId = role.id;

    for (const code of [PERMISSIONS.AUTH_SESSION_READ, PERMISSIONS.PATIENT_READ]) {
      const permission = await prisma.permission.upsert({
        where: { code },
        update: {},
        create: { code, name: code },
      });
      await prisma.rolePermission.upsert({
        where: {
          roleId_permissionId: { roleId: role.id, permissionId: permission.id },
        },
        update: {},
        create: { roleId: role.id, permissionId: permission.id },
      });
    }

    const passwordHash = await hashPassword(password);
    const user = await prisma.user.upsert({
      where: { email },
      update: {
        passwordHash,
        status: UserStatus.ACTIVE,
        deletedAt: null,
        firstName: "Phase",
        lastName: "Tester",
      },
      create: {
        email,
        passwordHash,
        firstName: "Phase",
        lastName: "Tester",
        status: UserStatus.ACTIVE,
      },
    });
    userId = user.id;

    await prisma.userRole.upsert({
      where: { userId_roleId: { userId, roleId } },
      update: {},
      create: { userId, roleId },
    });
    await prisma.userFacility.upsert({
      where: { userId_facilityId: { userId, facilityId: facilityA } },
      update: { isPrimary: true },
      create: { userId, facilityId: facilityA, isPrimary: true },
    });
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("logs in with valid credentials and sets session cookie", async () => {
    const request = new Request("http://localhost/api/v1/auth/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    const response = await loginPost(request);
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.user.email).toBe(email);
    expect(body.user.passwordHash).toBeUndefined();
    expect(JSON.stringify(body)).not.toContain("password");
    const cookie = response.cookies.get(SESSION_COOKIE_NAME);
    expect(cookie?.value).toBeTruthy();
  });

  it("rejects invalid password with generic error", async () => {
    const request = new Request("http://localhost/api/v1/auth/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email, password: "wrong-password" }),
    });
    const response = await loginPost(request);
    expect(response.status).toBe(401);
    const body = await response.json();
    expect(body.message).toBe("Invalid credentials.");
  });

  it("rejects unknown account with generic error", async () => {
    const request = new Request("http://localhost/api/v1/auth/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: "missing@africare.local", password }),
    });
    const response = await loginPost(request);
    expect(response.status).toBe(401);
    const body = await response.json();
    expect(body.message).toBe("Invalid credentials.");
  });

  it("rejects inactive users", async () => {
    await prisma.user.update({
      where: { id: userId },
      data: { status: UserStatus.INACTIVE },
    });
    const request = new Request("http://localhost/api/v1/auth/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    const response = await loginPost(request);
    expect(response.status).toBe(401);
    await prisma.user.update({
      where: { id: userId },
      data: { status: UserStatus.ACTIVE },
    });
  });

  it("returns current user for authenticated session and forbids unauthorized facility", async () => {
    const token = await createSessionToken({ sub: userId, email });
    const meRequest = new Request("http://localhost/api/v1/auth/me", {
      headers: { cookie: `${SESSION_COOKIE_NAME}=${token}` },
    });
    const meResponse = await meGet(meRequest);
    expect(meResponse.status).toBe(200);
    const meBody = await meResponse.json();
    expect(meBody.user.id).toBe(userId);
    expect(meBody.user.passwordHash).toBeUndefined();

    const okCheck = new Request(
      `http://localhost/api/v1/authz/check?permission=${PERMISSIONS.PATIENT_READ}&facilityId=${facilityA}`,
      { headers: { cookie: `${SESSION_COOKIE_NAME}=${token}` } },
    );
    expect((await authzGet(okCheck)).status).toBe(200);

    const denied = new Request(
      `http://localhost/api/v1/authz/check?permission=${PERMISSIONS.PATIENT_READ}&facilityId=${facilityB}`,
      { headers: { cookie: `${SESSION_COOKIE_NAME}=${token}` } },
    );
    expect((await authzGet(denied)).status).toBe(403);
  });

  it("logout clears session cookie", async () => {
    const token = await createSessionToken({ sub: userId, email });
    const request = new Request("http://localhost/api/v1/auth/logout", {
      method: "POST",
      headers: { cookie: `${SESSION_COOKIE_NAME}=${token}` },
    });
    const response = await logoutPost(request);
    expect(response.status).toBe(200);
    const cookie = response.cookies.get(SESSION_COOKIE_NAME);
    expect(cookie?.value).toBe("");
  });
});
