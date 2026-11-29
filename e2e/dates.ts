const dayMs = 24 * 60 * 60 * 1000;
// The Booking window ends 14 days after today.
const windowDays = 14;

/**
 * A scenario's own date, `YYYY-MM-DD`: the n-th weekday (from 1) of the Booking window,
 * counted from the day after tomorrow so that a run crossing midnight stays inside it.
 * Give each scenario its own n, so that scenarios never share Slots.
 * Days are UTC calendar dates, as the server runs with `ADMIN_TZ=UTC`.
 */
export function scenarioDate(n: number, now = new Date()): string {
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  let found = 0;
  for (let offset = 2; offset <= windowDays; offset++) {
    const day = new Date(today + offset * dayMs);
    const weekday = day.getUTCDay();
    if (weekday !== 0 && weekday !== 6 && ++found === n) return day.toISOString().slice(0, 10);
  }
  throw new RangeError(`The Booking window has no weekday number ${n} after tomorrow`);
}
