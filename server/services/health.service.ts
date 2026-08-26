import type { HealthResponse } from "@/lib/validation/health";

const APP_VERSION = "0.1.0-phase-0";

/**
 * Application health for the Next.js API layer.
 * Kept in the service layer so route handlers stay thin.
 */
export function getApplicationHealth(): HealthResponse {
  return {
    status: "ok",
    service: "africare-web",
    version: APP_VERSION,
    timestamp: new Date().toISOString(),
  };
}
