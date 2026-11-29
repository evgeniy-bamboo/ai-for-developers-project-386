import type { Clock } from "../domain/clock.ts";
import { DomainError } from "../domain/errors.ts";
import { overlaps, parseInstant, slotGrid } from "../domain/slots.ts";
import type { SlotsListData, SlotsListResponse } from "../generated/types.gen.ts";
import type { BookingRepository } from "../repositories/bookings.ts";
import type { EventTypeRepository } from "../repositories/event-types.ts";

export function makeSlotsList({
  eventTypes,
  bookings,
  clock,
  timeZone,
}: {
  eventTypes: EventTypeRepository;
  bookings: BookingRepository;
  clock: Clock;
  timeZone: string;
}) {
  return async ({
    id,
    from,
    to,
  }: SlotsListData["path"] & SlotsListData["query"]): Promise<SlotsListResponse> => {
    const rangeStart = parseInstant(from, "from");
    const rangeEnd = parseInstant(to, "to");
    if (Temporal.Instant.compare(rangeStart, rangeEnd) >= 0) {
      throw new DomainError("invalid_input", "from must be before to");
    }
    const eventType = await eventTypes.get(id);
    if (eventType === undefined) {
      throw new DomainError("event_type_not_found", "Event type not found");
    }

    const now = clock();
    const booked = await bookings.listEndingAfter(now);
    return slotGrid({ now, timeZone, durationMinutes: eventType.durationMinutes })
      .filter(
        ({ startsAt }) =>
          Temporal.Instant.compare(rangeStart, startsAt) <= 0 &&
          Temporal.Instant.compare(startsAt, rangeEnd) < 0,
      )
      .filter((slot) => !booked.some((booking) => overlaps(slot, booking)))
      .map(({ startsAt, endsAt }) => ({
        startsAt: startsAt.toString(),
        endsAt: endsAt.toString(),
      }));
  };
}
