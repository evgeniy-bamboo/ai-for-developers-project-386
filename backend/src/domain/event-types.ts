import type { EventTypeInput } from "../generated/types.gen.ts";
import { DomainError } from "./errors.ts";

export type EventTypeData = { title: string; description?: string; durationMinutes: number };
export type EventType = EventTypeData & { id: string };

/** Event types created at startup, so the app is usable after every restart. */
export const seedEventTypes: EventTypeData[] = [
  {
    title: "Intro call",
    description: "A quick hello to see whether we are a good fit.",
    durationMinutes: 15,
  },
  {
    title: "Consultation",
    description: "Talk through one question or problem in detail.",
    durationMinutes: 30,
  },
  {
    title: "Deep dive",
    description: "A long session to work through a topic together.",
    durationMinutes: 60,
  },
];

/**
 * Checks the input limits as sent, then trims the text.
 * @throws {DomainError} `invalid_input`
 */
export function parseEventTypeInput(input: EventTypeInput): EventTypeData {
  if (input.title.length < 1 || input.title.length > 100) {
    throw new DomainError("invalid_input", "Title must be 1–100 characters");
  }
  if (input.description !== undefined && input.description.length > 1000) {
    throw new DomainError("invalid_input", "Description must be at most 1000 characters");
  }
  const minutes = input.durationMinutes;
  if (!Number.isInteger(minutes) || minutes < 15 || minutes > 240 || minutes % 15 !== 0) {
    throw new DomainError(
      "invalid_input",
      "Duration must be 15 to 240 minutes, in steps of 15 minutes",
    );
  }

  const title = input.title.trim();
  if (title === "") throw new DomainError("invalid_input", "Title must not be blank");
  const description = input.description?.trim();
  return { title, ...(description ? { description } : {}), durationMinutes: input.durationMinutes };
}

/** By duration, then title, then id, so the order is the same on every request. */
export function compareEventTypes(a: EventType, b: EventType): number {
  return (
    a.durationMinutes - b.durationMinutes ||
    a.title.localeCompare(b.title) ||
    (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
  );
}
