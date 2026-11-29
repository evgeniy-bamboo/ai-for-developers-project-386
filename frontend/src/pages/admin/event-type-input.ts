import type { EventTypeInput } from "../../generated/types.gen.ts";
import { formatDuration } from "../../lib/duration.ts";

/** 15 minutes to 4 hours, in 15-minute steps. */
export const durationOptions = Array.from({ length: 16 }, (_, i) => {
  const value = (i + 1) * 15;
  return { value, label: formatDuration(value) };
});

export const defaultDurationMinutes = 30;

export const titleMaxLength = 100;
export const descriptionMaxLength = 1000;

type FieldErrors = Partial<Record<"title" | "description", string>>;

/**
 * The input limits, checked as typed, like the backend does. The duration needs no check:
 * the dropdown offers only allowed values.
 */
export function fieldErrors(input: EventTypeInput): FieldErrors {
  const errors: FieldErrors = {};
  if (input.title.trim() === "") errors.title = "Enter a title.";
  else if (input.title.length > titleMaxLength) {
    errors.title = `Use at most ${titleMaxLength} characters.`;
  }
  if ((input.description?.length ?? 0) > descriptionMaxLength) {
    errors.description = `Use at most ${descriptionMaxLength} characters.`;
  }
  return errors;
}

/** The SDK throws the parsed error body, a plain object, not an `Error`. */
function errorCode(error: unknown): unknown {
  return typeof error === "object" && error !== null && "code" in error ? error.code : undefined;
}

export function isNotFound(error: unknown): boolean {
  return errorCode(error) === "event_type_not_found";
}

export function errorText(error: unknown): string {
  if (
    errorCode(error) === "invalid_input" &&
    typeof error === "object" &&
    error !== null &&
    "message" in error &&
    typeof error.message === "string"
  ) {
    return error.message;
  }
  if (isNotFound(error)) return "This event type no longer exists. It may have been deleted.";
  return "Something went wrong. Please try again.";
}
