import type { EventType, Slot } from "../../generated/types.gen.ts";

/** The Guest's picks as the URL holds them: `?type=&date=&slot=`. */
export type Picks = {
  typeId?: string;
  /** The Guest's local date, `YYYY-MM-DD`. */
  date?: string;
  /** The Slot's `startsAt`. */
  slot?: string;
};

type Resolved = {
  picks: Picks;
  type: EventType | undefined;
  /** The picked Slot, once the Slots have loaded. */
  slot: Slot | undefined;
  typeGone: boolean;
};

/**
 * The picks that still hold once the data has loaded. A pick that no longer matches is dropped
 * with every pick after it; nothing is written back, so the next pick overwrites the URL.
 * While data loads, the picks it would check are kept.
 */
export function resolvePicks({
  picks,
  eventTypes,
  slotsByDate,
}: {
  picks: Picks;
  /** `undefined` while loading. */
  eventTypes: EventType[] | undefined;
  /** The picked Event type's Slots by local date; `undefined` while loading. */
  slotsByDate: Map<string, Slot[]> | undefined;
}): Resolved {
  const none = { type: undefined, slot: undefined, typeGone: false };
  if (!picks.typeId) return { ...none, picks: {} };
  if (eventTypes === undefined) return { ...none, picks };

  const type = eventTypes.find(({ id }) => id === picks.typeId);
  if (type === undefined) return { ...none, picks: {}, typeGone: true };

  const resolved = { ...none, type };
  const { typeId, date } = picks;
  if (!date) return { ...resolved, picks: { typeId } };
  if (slotsByDate === undefined) return { ...resolved, picks };

  const daySlots = slotsByDate.get(date);
  if (daySlots === undefined) return { ...resolved, picks: { typeId } };
  const slot = daySlots.find(({ startsAt }) => startsAt === picks.slot);
  if (slot === undefined) return { ...resolved, picks: { typeId, date } };
  return { ...resolved, picks: { typeId, date, slot: slot.startsAt }, slot };
}
