// Dates and times in the browser's local time zone.

/** The local calendar date of `date`, `YYYY-MM-DD`. */
export function localDateKey(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

/** Items by the local date of their start (`YYYY-MM-DD`), each date in the given order. */
export function groupByLocalDate<T extends { startsAt: string }>(items: T[]): Map<string, T[]> {
  const byDate = new Map<string, T[]>();
  for (const item of items) {
    const key = localDateKey(new Date(item.startsAt));
    const group = byDate.get(key);
    if (group) group.push(item);
    else byDate.set(key, [item]);
  }
  return byDate;
}

/** Local midnight of a `YYYY-MM-DD` key. */
export function keyToDate(key: string): Date {
  const [year = 0, month = 1, day = 1] = key.split("-").map(Number);
  return new Date(year, month - 1, day);
}

/** Local time of an ISO instant, e.g. `09:30`. */
export function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
}

/** Local date, e.g. `Tuesday, June 2`. */
export function formatDate(date: Date): string {
  return date.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });
}

/** Local date and time of an ISO instant, e.g. `Jun 1, 2026, 09:30`. */
export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

/** The browser's IANA time zone. */
export function guestTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}
