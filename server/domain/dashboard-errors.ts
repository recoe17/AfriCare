export class DashboardServiceError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(message: string, status: number, code: string) {
    super(message);
    this.name = "DashboardServiceError";
    this.status = status;
    this.code = code;
  }
}
