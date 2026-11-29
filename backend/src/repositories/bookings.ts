import type { Booking } from "../domain/bookings.ts";
import { overlaps } from "../domain/slots.ts";

export interface BookingRepository {
  /**
   * Stores the Booking unless it overlaps a stored one. Atomic: two concurrent calls for
   * overlapping times never both succeed. Makes the id.
   */
  add(data: Omit<Booking, "id">): Promise<Booking | "overlap">;
  /** The Bookings with `endsAt` after `instant`, in any order. */
  listEndingAfter(instant: Temporal.Instant): Promise<Booking[]>;
}

function copy(booking: Booking): Booking {
  return { ...booking, eventType: { ...booking.eventType } };
}

/** Keeps Bookings in memory: they are lost on restart. */
export function makeBookingRepository(): BookingRepository {
  const bookings: Booking[] = [];

  return {
    async add(data) {
      // No `await` between the check and the insert, so no other request runs in between.
      if (bookings.some((booking) => overlaps(booking, data))) return "overlap";
      const booking = copy({ ...data, id: crypto.randomUUID() });
      bookings.push(booking);
      return copy(booking);
    },
    async listEndingAfter(instant) {
      return bookings
        .filter(({ endsAt }) => Temporal.Instant.compare(endsAt, instant) > 0)
        .map(copy);
    },
  };
}
