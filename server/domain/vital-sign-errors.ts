export class VitalSignServiceError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(message: string, status: number, code: string) {
    super(message);
    this.name = "VitalSignServiceError";
    this.status = status;
    this.code = code;
  }
}
