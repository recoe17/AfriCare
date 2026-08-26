/**
 * Shared API helpers for route handlers (error envelopes, etc.).
 * Expanded in later phases.
 */

export type ApiErrorBody = {
  code: string;
  message: string;
  requestId?: string;
  details?: unknown;
};

export function createApiError(
  code: string,
  message: string,
  options?: { requestId?: string; details?: unknown },
): ApiErrorBody {
  return {
    code,
    message,
    ...(options?.requestId ? { requestId: options.requestId } : {}),
    ...(options?.details !== undefined ? { details: options.details } : {}),
  };
}
