/**
 * Simple in-memory login rate limiting for Capstone demos.
 * Not distributed — replace with Redis/etc. for production scale later.
 */

type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();

const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 20;

export function assertNotRateLimited(key: string): void {
  const now = Date.now();
  const existing = buckets.get(key);
  if (!existing || existing.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + WINDOW_MS });
    return;
  }
  if (existing.count >= MAX_ATTEMPTS) {
    const err = new Error("Too many login attempts. Please try again later.");
    err.name = "RateLimitError";
    throw err;
  }
  existing.count += 1;
}

export function clearRateLimitBucketsForTests() {
  buckets.clear();
}
