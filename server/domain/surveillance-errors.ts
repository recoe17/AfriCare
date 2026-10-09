export class SurveillanceServiceError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;

  constructor(message: string, status: number, code: string, details?: unknown) {
    super(message);
    this.name = "SurveillanceServiceError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}
