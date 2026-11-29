import { DomainError } from "./errors.ts";

/** A time span `[startsAt, endsAt)`: a Slot or a Booking. */
export type Interval = { startsAt: Temporal.Instant; endsAt: Temporal.Instant };

const slotStepMinutes = 15;
const opening = Temporal.PlainTime.from("09:00");
const closing = Temporal.PlainTime.from("18:00");
/** The Booking window, in calendar days after today: tomorrow through +14 days. */
const windowDays = { first: 1, last: 14 };

/** Wall-clock time on a date in the zone → instant. A DST gap moves forward. */
function wallClock(date: Temporal.PlainDate, time: Temporal.PlainTime, timeZone: string) {
  return date.toZonedDateTime({ timeZone, plainTime: time }).toInstant();
}

/**
 * Every Slot of `durationMinutes` in the Booking window that starts on the 15-minute grid and
 * starts and ends within Working hours, earliest first. It ignores Bookings.
 *
 * Working hours are Mon–Fri 09:00–18:00 wall-clock time in `timeZone`, so they follow DST. The
 * window compares calendar dates in `timeZone`, never midnight instants: some zones skip midnight.
 */
export function slotGrid({
  now,
  timeZone,
  durationMinutes,
}: {
  now: Temporal.Instant;
  timeZone: string;
  durationMinutes: number;
}): Interval[] {
  const today = now.toZonedDateTimeISO(timeZone).toPlainDate();
  const slots: Interval[] = [];
  for (let days = windowDays.first; days <= windowDays.last; days += 1) {
    const date = today.add({ days });
    if (date.dayOfWeek > 5) continue;
    const close = wallClock(date, closing, timeZone);
    for (
      let time = opening;
      Temporal.PlainTime.compare(time, closing) < 0;
      time = time.add({ minutes: slotStepMinutes })
    ) {
      // On the wall-clock grid, not instant + 15 minutes, so a DST shift keeps the quarter hours.
      const startsAt = wallClock(date, time, timeZone);
      const endsAt = startsAt.add({ minutes: durationMinutes });
      if (Temporal.Instant.compare(endsAt, close) > 0) break;
      slots.push({ startsAt, endsAt });
    }
  }
  return slots;
}

/** Whether two intervals share any time. Back-to-back intervals do not overlap. */
export function overlaps(a: Interval, b: Interval): boolean {
  return (
    Temporal.Instant.compare(a.startsAt, b.endsAt) < 0 &&
    Temporal.Instant.compare(b.startsAt, a.endsAt) < 0
  );
}

/**
 * An ISO 8601 date-time with an offset → instant.
 * @throws {DomainError} `invalid_input`
 */
export function parseInstant(value: string, field: string): Temporal.Instant {
  try {
    return Temporal.Instant.from(value);
  } catch {
    throw new DomainError("invalid_input", `${field} must be an ISO 8601 date-time with an offset`);
  }
}
