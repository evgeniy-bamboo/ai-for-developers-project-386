import { parseEventTypeInput } from "../domain/event-types.ts";
import type { EventType, EventTypeInput } from "../generated/types.gen.ts";
import type { EventTypeRepository } from "../repositories/event-types.ts";

export function makeEventTypesCreate({ eventTypes }: { eventTypes: EventTypeRepository }) {
  return async (input: EventTypeInput): Promise<EventType> =>
    eventTypes.create(parseEventTypeInput(input));
}
