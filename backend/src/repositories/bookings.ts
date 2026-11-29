import type { Booking } from "../domain/bookings.ts";

export interface BookingRepository {
  /** The Bookings with `endsAt` after `instant`, in any order. */
  listEndingAfter(instant: Temporal.Instant): Promise<Booking[]>;
}

/** Keeps Bookings in memory: they are lost on restart. */
export function makeBookingRepository(): BookingRepository {
  const bookings: Booking[] = [];

  return {
    async listEndingAfter(instant) {
      return bookings
        .filter(({ endsAt }) => Temporal.Instant.compare(endsAt, instant) > 0)
        .map((booking) => ({ ...booking, eventType: { ...booking.eventType } }));
    },
  };
}
