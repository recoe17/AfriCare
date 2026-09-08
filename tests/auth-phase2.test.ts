import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { SignJWT } from "jose";

import { GENERIC_AUTH_ERROR, PERMISSIONS, ROLES } from "@/lib/auth/constants";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { clearRateLimitBucketsForTests } from "@/lib/auth/rate-limit";
import { createSessionToken, verifySessionToken } from "@/lib/auth/session";
import type { AuthenticatedUser } from "@/server/domain/auth-context";
import {
  loginWithPassword,
  userHasFacilityAccess,
  userHasPermission,
  userHasRole,
} from "@/server/services/auth.service";

function makeUser(overrides: Partial<AuthenticatedUser> = {}): AuthenticatedUser {
  return {
    id: "11111111-1111-4111-8111-111111111111",
    email: "clinician@africare.local",
    firstName: "Chipo",
    lastName: "Clinician",
    status: "ACTIVE",
    roles: [ROLES.CLINICIAN],
    permissions: [PERMISSIONS.PATIENT_READ, PERMISSIONS.AUTH_SESSION_READ],
    facilities: [
      {
        id: "22222222-2222-4222-8222-222222222222",
        code: "AFRI-DEMO-01",
        name: "Demo 1",
        isPrimary: true,
      },
      {
        id: "33333333-3333-4333-8333-333333333333",
        code: "AFRI-DEMO-02",
        name: "Demo 2",
        isPrimary: false,
      },
    ],
    primaryFacility: {
      id: "22222222-2222-4222-8222-222222222222",
      code: "AFRI-DEMO-01",
      name: "Demo 1",
      isPrimary: true,
    },
    ...overrides,
  };
}

describe("password hashing", () => {
  it("hashes and verifies with Argon2id and never equals plaintext", async () => {
    const plaintext = "AfriCare-Test-Password-123!";
    const hashed = await hashPassword(plaintext);
    expect(hashed).not.toEqual(plaintext);
    expect(hashed.startsWith("$argon2")).toBe(true);
    expect(await verifyPassword(hashed, plaintext)).toBe(true);
    expect(await verifyPassword(hashed, "wrong")).toBe(false);
  });
});

describe("session tokens", () => {
  beforeAll(() => {
    if (!process.env.AUTH_SECRET || process.env.AUTH_SECRET.length < 32) {
      process.env.AUTH_SECRET = "phase2-test-auth-secret-value-32chars-min";
    }
  });

  it("creates and verifies a session token", async () => {
    const token = await createSessionToken({
      sub: "11111111-1111-1111-1111-111111111111",
      email: "admin@africare.local",
    });
    const payload = await verifySessionToken(token);
    expect(payload?.sub).toBe("11111111-1111-1111-1111-111111111111");
    expect(payload?.email).toBe("admin@africare.local");
  });

  it("rejects expired session tokens", async () => {
    const secret = new TextEncoder().encode(process.env.AUTH_SECRET);
    const expired = await new SignJWT({ email: "admin@africare.local" })
      .setProtectedHeader({ alg: "HS256" })
      .setSubject("11111111-1111-1111-1111-111111111111")
      .setIssuedAt(Math.floor(Date.now() / 1000) - 3600)
      .setExpirationTime(Math.floor(Date.now() / 1000) - 10)
      .sign(secret);
    expect(await verifySessionToken(expired)).toBeNull();
  });
});

describe("RBAC helpers", () => {
  afterEach(() => {
    clearRateLimitBucketsForTests();
  });

  it("respects roles and permissions", () => {
    const user = makeUser();
    expect(userHasRole(user, ROLES.CLINICIAN)).toBe(true);
    expect(userHasRole(user, ROLES.SYSTEM_ADMIN)).toBe(false);
    expect(userHasPermission(user, PERMISSIONS.PATIENT_READ)).toBe(true);
    expect(userHasPermission(user, PERMISSIONS.AUDIT_LOG_READ)).toBe(false);
  });

  it("respects facility membership and does not treat primary as global access", () => {
    const user = makeUser();
    expect(userHasFacilityAccess(user, "22222222-2222-4222-8222-222222222222")).toBe(true);
    expect(userHasFacilityAccess(user, "33333333-3333-4333-8333-333333333333")).toBe(true);
    expect(userHasFacilityAccess(user, "44444444-4444-4444-8444-444444444444")).toBe(false);
    expect(userHasPermission(user, PERMISSIONS.AUDIT_LOG_READ)).toBe(false);
  });

  it("handles multiple roles", () => {
    const user = makeUser({
      roles: [ROLES.CLINICIAN, ROLES.NURSE],
      permissions: [PERMISSIONS.PATIENT_READ, PERMISSIONS.VITAL_CREATE],
    });
    expect(userHasRole(user, ROLES.NURSE)).toBe(true);
    expect(userHasPermission(user, PERMISSIONS.VITAL_CREATE)).toBe(true);
  });
});

describe("login error message", () => {
  it("uses a generic credentials message constant", () => {
    expect(GENERIC_AUTH_ERROR).toBe("Invalid credentials.");
  });
});

// Guard that loginWithPassword is exported for integration tests when DB is available
describe("auth service exports", () => {
  it("exports loginWithPassword", () => {
    expect(typeof loginWithPassword).toBe("function");
  });
});
