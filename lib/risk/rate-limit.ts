/**
 * Process-local limit for risk-assessment creation.
 * Stops one session from driving unbounded FastAPI calls.
 * Not shared across Node processes.
 */

type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();

const WINDOW_MS = 60_000;
const MAX_REQUESTS = 30;

export class RiskRateLimitError extends Error {
  constructor() {
    super("Too many risk assessment requests.");
    this.name = "RiskRateLimitError";
  }
}

export function assertRiskCreateNotRateLimited(userId: string) {
  const now = Date.now();
  const existing = buckets.get(userId);
  if (!existing || existing.resetAt <= now) {
    buckets.set(userId, { count: 1, resetAt: now + WINDOW_MS });
    return;
  }
  if (existing.count >= MAX_REQUESTS) {
    throw new RiskRateLimitError();
  }
  existing.count += 1;
}

export function clearRiskCreateRateLimitsForTests() {
  buckets.clear();
}
