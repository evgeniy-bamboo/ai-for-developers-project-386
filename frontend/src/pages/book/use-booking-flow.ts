import { useQuery } from "@tanstack/react-query";
import { eventTypesListOptions } from "@/generated/@tanstack/react-query.gen.ts";
import { resolvePicks } from "./picks.ts";
import { useUrlStore } from "./use-url-store.ts";

type Notice = { code: "event_type_not_found"; text: string };

const noticeText = {
  event_type_not_found: "This event type is no longer offered. Please choose another one.",
} as const;

/**
 * The booking page's state: the picks from the URL checked against the loaded data on every
 * render. Stale picks are ignored, not cleaned from the URL; the next pick overwrites them.
 */
export function useBookingFlow() {
  const store = useUrlStore();
  const eventTypes = useQuery(eventTypesListOptions());
  const { picks, type, typeGone } = resolvePicks({
    picks: store.picks,
    eventTypes: eventTypes.data,
  });

  const notice: Notice | undefined = typeGone
    ? { code: "event_type_not_found", text: noticeText.event_type_not_found }
    : undefined;

  return {
    eventTypes,
    /** The picks that still hold. */
    picks,
    type,
    notice,
    /** Picks an Event type, dropping the date and time; `undefined` reopens the list. */
    pickType(typeId: string | undefined) {
      store.set({ typeId });
    },
  };
}
