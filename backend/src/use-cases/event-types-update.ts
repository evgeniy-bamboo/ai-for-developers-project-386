import { DomainError } from "../domain/errors.ts";
import { parseEventTypeInput } from "../domain/event-types.ts";
import type { EventType, EventTypesUpdateData } from "../generated/types.gen.ts";
import type { EventTypeRepository } from "../repositories/event-types.ts";

/** Replaces the whole Event type. Bookings keep their own snapshot, so they do not change. */
export function makeEventTypesUpdate({ eventTypes }: { eventTypes: EventTypeRepository }) {
  return async ({
    id,
    input,
  }: EventTypesUpdateData["path"] & {
    input: EventTypesUpdateData["body"];
  }): Promise<EventType> => {
    const eventType = { ...parseEventTypeInput(input), id };
    if (!(await eventTypes.update(eventType))) {
      throw new DomainError("event_type_not_found", "Event type not found");
    }
    return eventType;
  };
}
