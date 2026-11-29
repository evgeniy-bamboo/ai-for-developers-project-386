import type { Booking } from "../../generated/types.gen.ts";
import { groupByLocalDate, keyToDate, localDateKey } from "../../lib/time.ts";

/** The Bookings of one local date. `relative` names today and tomorrow. */
export type AgendaDay = {
  /** `YYYY-MM-DD` in the browser's time zone. */
  key: string;
  /** Local midnight. */
  date: Date;
  relative?: "Today" | "Tomorrow";
  bookings: Booking[];
};

/** The Bookings by the browser's local date of their start, in the server's order. */
export function groupBookingsByDay(bookings: Booking[], now: Date): AgendaDay[] {
  const today = localDateKey(now);
  const tomorrow = localDateKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1));
  return [...groupByLocalDate(bookings)].map(([key, dayBookings]) => {
    const relative = key === today ? "Today" : key === tomorrow ? "Tomorrow" : undefined;
    return { key, date: keyToDate(key), ...(relative && { relative }), bookings: dayBookings };
  });
}

/** Started, and listed, so not yet ended. */
export function isInProgress(booking: Booking, now: Date): boolean {
  return Date.parse(booking.startsAt) <= now.getTime();
}
