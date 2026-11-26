import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { DemoPath } from "@/components/shared/demo-path";
import { PERMISSIONS, ROLES } from "@/lib/auth/constants";
import type { AuthenticatedUser } from "@/server/domain/auth-context";

const clinician: AuthenticatedUser = {
  id: "user-1",
  email: "clinician@africare.local",
  firstName: "Demo",
  lastName: "Clinician",
  status: "ACTIVE",
  roles: [ROLES.CLINICIAN],
  permissions: [
    PERMISSIONS.PATIENT_READ,
    PERMISSIONS.RISK_ASSESSMENT_READ,
    PERMISSIONS.SURVEILLANCE_READ,
  ],
  facilities: [{ id: "fac-1", code: "AFRI-DEMO-01", name: "AfriCare Demo Clinic", isPrimary: true }],
  primaryFacility: { id: "fac-1", code: "AFRI-DEMO-01", name: "AfriCare Demo Clinic", isPrimary: true },
};

describe("demonstration navigation", () => {
  it("shows a three-step demonstration path", () => {
    const html = renderToStaticMarkup(createElement(DemoPath, { user: clinician, current: "patients" }));
    expect(html).toContain("How to show AfriCare");
    expect(html).toContain("Score a patient");
    expect(html).toContain("Compare the models");
    expect(html).toContain("Check outbreak signals");
    expect(html).toContain("Click a name, then Run risk assessment");
    expect(html).toContain("scoring=ready");
  });
});
