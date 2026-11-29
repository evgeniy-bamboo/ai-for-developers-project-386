import type { EventType } from "../../generated/types.gen.ts";

/** The Guest's picks as the URL holds them: `?type=&date=&slot=`. */
export type Picks = {
  typeId?: string;
  /** The Guest's local date, `YYYY-MM-DD`. */
  date?: string;
  /** The Slot's `startsAt`. */
  slot?: string;
};

/**
 * The picks that still hold once the data has loaded. A pick that no longer matches is dropped
 * with every pick after it; nothing is written back, so the next pick overwrites the URL.
 */
export function resolvePicks({
  picks,
  eventTypes,
}: {
  picks: Picks;
  /** `undefined` while loading. */
  eventTypes: EventType[] | undefined;
}): { picks: Picks; type: EventType | undefined; typeGone: boolean } {
  if (!picks.typeId) return { picks: {}, type: undefined, typeGone: false };
  if (eventTypes === undefined) return { picks, type: undefined, typeGone: false };

  const type = eventTypes.find(({ id }) => id === picks.typeId);
  if (type === undefined) return { picks: {}, type: undefined, typeGone: true };
  return { picks, type, typeGone: false };
}
