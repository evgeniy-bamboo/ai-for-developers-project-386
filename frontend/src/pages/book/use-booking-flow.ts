import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { eventTypesListOptions, slotsListOptions } from "@/generated/@tanstack/react-query.gen.ts";
import { keyToDate } from "@/lib/time.ts";
import { resolvePicks } from "./picks.ts";
import { groupSlotsByLocalDate } from "./slots.ts";
import { useUrlStore } from "./use-url-store.ts";

type Notice = { code: "event_type_not_found"; text: string };

const noticeText = {
  event_type_not_found: "This event type is no longer offered. Please choose another one.",
} as const;

const calendarDays = 16;

/**
 * The booking page's state: the picks from the URL checked against the loaded data on every
 * render. Stale picks are ignored, not cleaned from the URL; the next pick overwrites them.
 */
export function useBookingFlow() {
  const store = useUrlStore();
  // Once per page: the backend alone decides which of these times are bookable.
  const [range] = useState(() => {
    const from = new Date();
    return { from, to: new Date(from.getTime() + calendarDays * 24 * 60 * 60 * 1000) };
  });

  const eventTypes = useQuery(eventTypesListOptions());
  const { type } = resolvePicks({
    picks: store.picks,
    eventTypes: eventTypes.data,
    slotsByDate: undefined,
  });
  const slots = useQuery({
    ...slotsListOptions({
      path: { id: type?.id ?? "" },
      query: { from: range.from.toISOString(), to: range.to.toISOString() },
    }),
    enabled: type !== undefined,
  });
  const slotsByDate = useMemo(() => slots.data && groupSlotsByLocalDate(slots.data), [slots.data]);
  const { picks, slot, typeGone } = resolvePicks({
    picks: store.picks,
    eventTypes: eventTypes.data,
    slotsByDate,
  });

  const notice: Notice | undefined = typeGone
    ? { code: "event_type_not_found", text: noticeText.event_type_not_found }
    : undefined;
  const firstDate = slotsByDate?.keys().next().value;

  return {
    eventTypes,
    slots,
    /** The picked Event type's Slots by the Guest's local date; `undefined` while loading. */
    slotsByDate,
    /** The calendar's month bounds. */
    range,
    /** The first local date with free Slots, where the calendar opens. */
    firstDate: firstDate === undefined ? undefined : keyToDate(firstDate),
    /** The picks that still hold. */
    picks,
    type,
    slot,
    notice,
    /** Picks an Event type, dropping the date and time; `undefined` reopens the list. */
    pickType(typeId: string | undefined) {
      store.set({ typeId });
    },
    /** Picks a local date (`YYYY-MM-DD`), dropping the time. */
    pickDate(date: string | undefined) {
      store.set({ typeId: picks.typeId, date });
    },
    /** Picks a Slot by its `startsAt`; `undefined` reopens the date and time. */
    pickSlot(startsAt: string | undefined) {
      store.set({ ...picks, slot: startsAt });
    },
  };
}
