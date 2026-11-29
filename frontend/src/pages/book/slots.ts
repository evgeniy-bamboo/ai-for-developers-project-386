import type { Slot } from "../../generated/types.gen.ts";
import { localDateKey } from "../../lib/time.ts";

/** The Slots by the Guest's local date (`YYYY-MM-DD`), in the server's order. */
export function groupSlotsByLocalDate(slots: Slot[]): Map<string, Slot[]> {
  const byDate = new Map<string, Slot[]>();
  for (const slot of slots) {
    const key = localDateKey(new Date(slot.startsAt));
    const group = byDate.get(key);
    if (group) group.push(slot);
    else byDate.set(key, [slot]);
  }
  return byDate;
}

/** Morning: starts before 12:00 local time; afternoon: from 12:00. */
export function splitByDayPart(slots: Slot[]): { morning: Slot[]; afternoon: Slot[] } {
  const morning: Slot[] = [];
  const afternoon: Slot[] = [];
  for (const slot of slots) {
    (new Date(slot.startsAt).getHours() < 12 ? morning : afternoon).push(slot);
  }
  return { morning, afternoon };
}
