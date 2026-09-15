export class EncounterServiceError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(message: string, status: number, code: string) {
    super(message);
    this.name = "EncounterServiceError";
    this.status = status;
    this.code = code;
  }
}
