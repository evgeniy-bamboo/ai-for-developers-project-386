import { CircleAlert } from "lucide-react";
import { Alert, AlertTitle } from "@/components/ui/alert.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Calendar } from "@/components/ui/calendar.tsx";
import type { Slot } from "@/generated/types.gen.ts";
import { formatDate, formatTime, guestTimeZone, keyToDate, localDateKey } from "@/lib/time.ts";
import { Spinner } from "./section.tsx";
import { splitByDayPart } from "./slots.ts";
import type { useBookingFlow } from "./use-booking-flow.ts";

/** Section 2: a calendar of the dates with free Slots and the picked date's Slots. */
export function DateTimePicker({ flow }: { flow: ReturnType<typeof useBookingFlow> }) {
  const { slots, slotsByDate, picks } = flow;
  if (slots.isError) {
    return (
      <Alert variant="destructive">
        <CircleAlert aria-hidden="true" />
        <AlertTitle className="flex flex-wrap items-center justify-between gap-2">
          Could not load the available times.
          <Button variant="outline" size="sm" onClick={() => void slots.refetch()}>
            Retry
          </Button>
        </AlertTitle>
      </Alert>
    );
  }
  // The calendar mounts once the Slots are here, so it opens on the first date with free Slots.
  if (slotsByDate === undefined) return <Spinner label="Loading available dates…" />;
  if (slotsByDate.size === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        No free times in the next two weeks. Please choose another event type or check back later.
      </p>
    );
  }

  const date = picks.date === undefined ? undefined : keyToDate(picks.date);
  const daySlots = picks.date === undefined ? [] : (slotsByDate.get(picks.date) ?? []);

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">
        Times are shown in your time zone, {guestTimeZone()}.
      </p>
      <div className="grid gap-5 sm:grid-cols-[auto_1fr]">
        <Calendar
          mode="single"
          selected={date}
          defaultMonth={date ?? flow.firstDate}
          onSelect={(picked) => flow.pickDate(picked && localDateKey(picked))}
          disabled={(day) => !slotsByDate.has(localDateKey(day))}
          startMonth={flow.range.from}
          endMonth={flow.range.to}
        />
        <div>
          {date === undefined ? (
            <p className="text-sm text-muted-foreground">Pick a date first.</p>
          ) : slots.isFetching ? (
            // After a conflict the old times may be gone: hide them until the new ones are here.
            <Spinner label="Refreshing times…" />
          ) : (
            <>
              <h3 className="mb-3 text-sm font-semibold">{formatDate(date)}</h3>
              <SlotGroups slots={daySlots} onPick={(startsAt) => flow.pickSlot(startsAt)} />
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function SlotGroups({ slots, onPick }: { slots: Slot[]; onPick: (startsAt: string) => void }) {
  const { morning, afternoon } = splitByDayPart(slots);
  const groups = [
    { label: "Morning", slots: morning },
    { label: "Afternoon", slots: afternoon },
  ].filter((group) => group.slots.length > 0);

  return (
    <div className="flex flex-col gap-3">
      {groups.map((group) => (
        <fieldset key={group.label}>
          <legend className="mb-1.5 text-xs font-medium tracking-wide text-muted-foreground uppercase">
            {group.label}
          </legend>
          <div className="flex flex-wrap gap-1.5">
            {group.slots.map((slot) => (
              <Button
                key={slot.startsAt}
                variant="secondary"
                size="sm"
                // Taller on narrow (touch) screens, so a time is easy to tap.
                className="h-10 px-3 sm:h-7 sm:px-2.5"
                onClick={() => onPick(slot.startsAt)}
              >
                {formatTime(slot.startsAt)}
              </Button>
            ))}
          </div>
        </fieldset>
      ))}
    </div>
  );
}
