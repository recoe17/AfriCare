import { appendAuditLog, type CreateAuditLogInput } from "@/server/repositories/audit.repository";

export async function recordAuditEvent(input: CreateAuditLogInput) {
  try {
    return await appendAuditLog(input);
  } catch {
    // Audit must not break auth/authz flows (e.g. tests with non-UUID fixtures).
    console.error("Failed to append audit log");
    return null;
  }
}
