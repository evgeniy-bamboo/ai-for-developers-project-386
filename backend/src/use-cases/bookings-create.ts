import { parseBookingInput } from "../domain/bookings.ts";
import type { Clock } from "../domain/clock.ts";
import { DomainError } from "../domain/errors.ts";
import { slotGrid } from "../domain/slots.ts";
import type { Booking, BookingInput } from "../generated/types.gen.ts";
import type { BookingRepository } from "../repositories/bookings.ts";
import type { EventTypeRepository } from "../repositories/event-types.ts";

export function makeBookingsCreate({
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
  return async (input: BookingInput): Promise<Booking> => {
    const { eventTypeId, startsAt, ...guest } = parseBookingInput(input);
    const eventType = await eventTypes.get(eventTypeId);
    if (eventType === undefined) {
      throw new DomainError("event_type_not_found", "Event type not found");
    }

    const now = clock();
    const slot = slotGrid({ now, timeZone, durationMinutes: eventType.durationMinutes }).find(
      (gridSlot) => gridSlot.startsAt.equals(startsAt),
    );
    if (slot === undefined) {
      throw new DomainError(
        "invalid_slot",
        "startsAt is not a Slot start in the Booking window and Working hours",
      );
    }

    const booking = await bookings.add({
      eventType: {
        id: eventType.id,
        title: eventType.title,
        durationMinutes: eventType.durationMinutes,
      },
      ...slot,
      ...guest,
      createdAt: now,
    });
    if (booking === "overlap") {
      throw new DomainError("slot_taken", "Another Booking overlaps this Slot");
    }
    return {
      ...booking,
      startsAt: booking.startsAt.toString(),
      endsAt: booking.endsAt.toString(),
      createdAt: booking.createdAt.toString(),
    };
  };
}
