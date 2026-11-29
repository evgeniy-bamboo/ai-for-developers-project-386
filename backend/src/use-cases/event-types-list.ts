import { compareEventTypes } from "../domain/event-types.ts";
import type { EventTypesListResponse } from "../generated/types.gen.ts";
import type { EventTypeRepository } from "../repositories/event-types.ts";

export function makeEventTypesList({ eventTypes }: { eventTypes: EventTypeRepository }) {
  return async (): Promise<EventTypesListResponse> =>
    (await eventTypes.list()).toSorted(compareEventTypes);
}
