import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import {
  bookingsCreateMutation,
  eventTypesListOptions,
  slotsListOptions,
} from "@/generated/@tanstack/react-query.gen.ts";
import type { Booking } from "@/generated/types.gen.ts";
import { keyToDate } from "@/lib/time.ts";
import { noticeOf, recoverFrom } from "./booking-error.ts";
import type { Notice } from "./booking-error.ts";
import { toBookingInput } from "./details.ts";
import type { Details } from "./details.ts";
import { resolvePicks } from "./picks.ts";
import { groupSlotsByLocalDate } from "./slots.ts";
import { useUrlStore } from "./use-url-store.ts";

const calendarDays = 16;
const noDetails: Details = { email: "", name: "", notes: "" };

/**
 * The booking page's state: the picks from the URL checked against the loaded data on every
 * render. Stale picks are ignored, not cleaned from the URL; the next pick overwrites them.
 * The Guest's details live here, not in the form, so they survive the form closing on an error.
 */
export function useBookingFlow() {
  const store = useUrlStore();
  const queryClient = useQueryClient();
  // Once per page: the backend alone decides which of these times are bookable.
  const [range] = useState(() => {
    const from = new Date();
    return { from, to: new Date(from.getTime() + calendarDays * 24 * 60 * 60 * 1000) };
  });
  const [details, setDetails] = useState(noDetails);
  const [bookingNotice, setBookingNotice] = useState<Notice>();
  const [formError, setFormError] = useState<string>();
  const [booked, setBooked] = useState<Booking>();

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

  const refreshSlots = () => queryClient.invalidateQueries({ queryKey: [{ _id: "slotsList" }] });
  const booking = useMutation({
    ...bookingsCreateMutation(),
    onMutate() {
      setFormError(undefined);
      setBookingNotice(undefined);
    },
    onSuccess(created) {
      setBooked(created);
      setDetails(noDetails);
      store.set({});
      void refreshSlots();
    },
    onError(error) {
      const recovery = recoverFrom(error);
      if (recovery.action === "keep-form") {
        setFormError(recovery.formError);
        return;
      }
      setBookingNotice(recovery.notice);
      if (recovery.action === "reopen-date-time") {
        void refreshSlots();
        store.set({ typeId: picks.typeId, date: picks.date });
      } else {
        void queryClient.invalidateQueries({ queryKey: [{ _id: "eventTypesList" }] });
        store.set({});
      }
    },
  });

  const notice = bookingNotice ?? (typeGone ? noticeOf("event_type_not_found") : undefined);
  const firstDate = slotsByDate?.keys().next().value;
  const pick = (next: typeof picks) => {
    setBookingNotice(undefined);
    setFormError(undefined);
    store.set(next);
  };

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
    details,
    setDetails,
    /** Why the last booking failed, shown in the form. */
    formError,
    submitting: booking.isPending,
    /** The Booking just made: the confirmation replaces the page. */
    booked,
    /** Picks an Event type, dropping the date and time; `undefined` reopens the list. */
    pickType(typeId: string | undefined) {
      pick({ typeId });
    },
    /** Picks a local date (`YYYY-MM-DD`), dropping the time. */
    pickDate(date: string | undefined) {
      pick({ typeId: picks.typeId, date });
    },
    /** Picks a Slot by its `startsAt`; `undefined` reopens the date and time. */
    pickSlot(startsAt: string | undefined) {
      pick({ ...picks, slot: startsAt });
    },
    /** Books the picked Slot with the details; the form checks them first. */
    submit() {
      if (type === undefined || slot === undefined) return;
      booking.mutate({
        body: toBookingInput({ eventTypeId: type.id, startsAt: slot.startsAt, details }),
      });
    },
    /** Leaves the confirmation for a fresh booking page. */
    restart() {
      setBooked(undefined);
      booking.reset();
      store.set({});
    },
  };
}
