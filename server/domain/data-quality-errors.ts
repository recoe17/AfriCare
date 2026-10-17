export class DataQualityServiceError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(message: string, status: number, code: string) {
    super(message);
    this.name = "DataQualityServiceError";
    this.status = status;
    this.code = code;
  }
}
