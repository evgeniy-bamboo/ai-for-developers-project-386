import type { Booking as BookingResponse, BookingInput } from "../generated/types.gen.ts";
import { DomainError } from "./errors.ts";
import { parseInstant } from "./slots.ts";

/** A Guest's call with the Admin. `eventType` is a snapshot taken at booking time. */
export type Booking = {
  id: string;
  eventType: { id: string; title: string; durationMinutes: number };
  startsAt: Temporal.Instant;
  endsAt: Temporal.Instant;
  email: string;
  name: string;
  notes?: string;
  createdAt: Temporal.Instant;
};

/** The Booking as the API answers it, times in UTC. */
export function toBookingResponse(booking: Booking): BookingResponse {
  return {
    ...booking,
    startsAt: booking.startsAt.toString(),
    endsAt: booking.endsAt.toString(),
    createdAt: booking.createdAt.toString(),
  };
}

type BookingRequest = Pick<Booking, "startsAt" | "email" | "name" | "notes"> & {
  eventTypeId: string;
};

const emailPattern = /^[^\s@]+@[^\s@]+$/;

/**
 * Checks the input limits as sent, then trims the text. The email is trimmed only, never
 * lowercased, and its format is checked once trimmed.
 * @throws {DomainError} `invalid_input`
 */
export function parseBookingInput(input: BookingInput): BookingRequest {
  const startsAt = parseInstant(input.startsAt, "startsAt");
  if (input.email.length > 254) {
    throw new DomainError("invalid_input", "Email must be at most 254 characters");
  }
  const email = input.email.trim();
  if (!emailPattern.test(email)) throw new DomainError("invalid_input", "Email is not valid");
  if (input.name.length < 1 || input.name.length > 100) {
    throw new DomainError("invalid_input", "Name must be 1–100 characters");
  }
  const name = input.name.trim();
  if (name === "") throw new DomainError("invalid_input", "Name must not be blank");
  if (input.notes !== undefined && input.notes.length > 1000) {
    throw new DomainError("invalid_input", "Notes must be at most 1000 characters");
  }
  const notes = input.notes?.trim();
  return { eventTypeId: input.eventTypeId, startsAt, email, name, ...(notes ? { notes } : {}) };
}
