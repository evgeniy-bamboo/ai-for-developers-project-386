export type DomainErrorCode =
  | "invalid_input"
  | "event_type_not_found"
  | "invalid_slot"
  | "slot_taken";

/** A rule a request broke. The app's error handler maps `code` to the HTTP status. */
export class DomainError extends Error {
  readonly code: DomainErrorCode;

  constructor(code: DomainErrorCode, message: string) {
    super(message);
    this.name = "DomainError";
    this.code = code;
  }
}

/** The Event type is unknown or deleted. */
export function eventTypeNotFound(): DomainError {
  return new DomainError("event_type_not_found", "Event type not found");
}
