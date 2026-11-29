import { toBookingResponse } from "../domain/bookings.ts";
import type { Clock } from "../domain/clock.ts";
import type { BookingsListResponse } from "../generated/types.gen.ts";
import type { BookingRepository } from "../repositories/bookings.ts";

/** The Upcoming bookings: those that have not ended, in progress included, earliest first. */
export function makeBookingsList({
  bookings,
  clock,
}: {
  bookings: BookingRepository;
  clock: Clock;
}) {
  return async (): Promise<BookingsListResponse> =>
    (await bookings.listEndingAfter(clock()))
      .toSorted((a, b) => Temporal.Instant.compare(a.startsAt, b.startsAt))
      .map(toBookingResponse);
}
