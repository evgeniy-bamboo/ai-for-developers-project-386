import type {
  BookingsCreateError,
  EventTypesCreateError,
  EventTypesDeleteError,
  EventTypesUpdateError,
  SlotsListError,
} from "../generated/types.gen.ts";

/** Every error body the API declares. */
type ApiError =
  | BookingsCreateError
  | EventTypesCreateError
  | EventTypesUpdateError
  | EventTypesDeleteError
  | SlotsListError;

/**
 * Whether the generated SDK threw an API error body. The SDK throws the parsed body, a plain
 * object, not an `Error`; a network failure throws a `TypeError`. An undeclared code, such as
 * `internal_error`, still passes: callers fall back to a generic message.
 */
export function isApiError(error: unknown): error is ApiError {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    typeof error.code === "string" &&
    "message" in error &&
    typeof error.message === "string"
  );
}
