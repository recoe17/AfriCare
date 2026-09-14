import type { AuthenticatedUser } from "@/server/domain/auth-context";
import { AuthError } from "@/server/services/auth.service";

export class PatientServiceError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(message: string, status: number, code: string) {
    super(message);
    this.name = "PatientServiceError";
    this.status = status;
    this.code = code;
  }
}

export function authorizedFacilityIds(user: AuthenticatedUser): string[] {
  return user.facilities.map((f) => f.id);
}

export function assertFacilityInScope(
  user: AuthenticatedUser,
  facilityId: string,
  message = "You do not have access to this facility.",
): void {
  if (!user.facilities.some((f) => f.id === facilityId)) {
    throw new AuthError(message, 403, "FORBIDDEN");
  }
}

export function isPrismaUniqueViolation(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: string }).code === "P2002"
  );
}

export function uniqueViolationMessage(error: unknown): string {
  const target =
    typeof error === "object" &&
    error !== null &&
    "meta" in error &&
    typeof (error as { meta?: { target?: unknown } }).meta?.target !== "undefined"
      ? (error as { meta?: { target?: string[] | string } }).meta?.target
      : undefined;
  const joined = Array.isArray(target) ? target.join(",") : String(target ?? "");
  const lower = joined.toLowerCase();
  if (lower.includes("national") || lower === "identifier_value") {
    return "A patient with this national ID already exists.";
  }
  if (lower.includes("facility_mrn") || lower.includes("mrn")) {
    return "This medical record number is already in use at this facility.";
  }
  if (lower.includes("other") || lower.includes("identifier")) {
    return "This identifier already exists for the patient.";
  }
  return "A conflicting patient identifier already exists.";
}
