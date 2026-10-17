type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();
const WINDOW_MS = 60_000;
const MAX_REQUESTS = 20;

export class AssistantRateLimitError extends Error {
  constructor() {
    super("Too many Ask AfriCare questions. Wait a minute and try again.");
    this.name = "AssistantRateLimitError";
  }
}

export function assertAssistantNotRateLimited(userId: string) {
  const now = Date.now();
  const existing = buckets.get(userId);
  if (!existing || existing.resetAt <= now) {
    buckets.set(userId, { count: 1, resetAt: now + WINDOW_MS });
    return;
  }
  if (existing.count >= MAX_REQUESTS) throw new AssistantRateLimitError();
  existing.count += 1;
}

export function clearAssistantRateLimitsForTests() {
  buckets.clear();
}
