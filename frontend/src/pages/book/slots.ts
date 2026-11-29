import type { Slot } from "../../generated/types.gen.ts";

/** Morning: starts before 12:00 local time; afternoon: from 12:00. */
export function splitByDayPart(slots: Slot[]): { morning: Slot[]; afternoon: Slot[] } {
  const morning: Slot[] = [];
  const afternoon: Slot[] = [];
  for (const slot of slots) {
    (new Date(slot.startsAt).getHours() < 12 ? morning : afternoon).push(slot);
  }
  return { morning, afternoon };
}
