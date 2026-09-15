export class MedicationServiceError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(message: string, status: number, code: string) {
    super(message);
    this.name = "MedicationServiceError";
    this.status = status;
    this.code = code;
  }
}
