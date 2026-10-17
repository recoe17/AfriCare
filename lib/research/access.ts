import { PERMISSIONS } from "@/lib/auth/constants";

export function canReadResearch(permissions: readonly string[]) {
  return permissions.includes(PERMISSIONS.RISK_ASSESSMENT_READ);
}
