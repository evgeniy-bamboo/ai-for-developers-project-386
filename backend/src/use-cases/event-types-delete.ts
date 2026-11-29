import { DomainError } from "../domain/errors.ts";
import type { EventTypesDeleteData } from "../generated/types.gen.ts";
import type { EventTypeRepository } from "../repositories/event-types.ts";

/** Bookings of the deleted Event type keep their own snapshot, so they do not change. */
export function makeEventTypesDelete({ eventTypes }: { eventTypes: EventTypeRepository }) {
  return async ({ id }: EventTypesDeleteData["path"]): Promise<void> => {
    if (!(await eventTypes.delete(id))) {
      throw new DomainError("event_type_not_found", "Event type not found");
    }
  };
}
