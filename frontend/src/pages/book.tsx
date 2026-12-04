import { CircleAlert } from "lucide-react";
import { Alert, AlertTitle } from "@/components/ui/alert.tsx";
import { formatDuration } from "@/lib/duration.ts";
import { formatDate, formatTime } from "@/lib/time.ts";
import { Confirmation } from "./book/confirmation.tsx";
import { DateTimePicker } from "./book/date-time.tsx";
import { DetailsForm } from "./book/details-form.tsx";
import { EventTypePicker } from "./book/event-types.tsx";
import { Section, sectionState, Summary } from "./book/section.tsx";
import { useBookingFlow } from "./book/use-booking-flow.ts";

export function BookPage() {
  const flow = useBookingFlow();
  const { type, slot, notice, booked } = flow;

  return (
    <>
      <title>Book a call · Call Calendar</title>
      <div className="mx-auto flex max-w-2xl flex-col gap-3">
        <h1 className="text-3xl font-bold">Book a call</h1>
        {booked ? (
          <Confirmation booking={booked} onRestart={() => flow.restart()} />
        ) : (
          <>
            {notice && (
              <Alert variant="destructive">
                <CircleAlert aria-hidden="true" />
                <AlertTitle>{notice.text}</AlertTitle>
              </Alert>
            )}

            <Section
              n={1}
              title="Event type"
              state={sectionState(type !== undefined, true)}
              summary={
                type && (
                  <Summary main={type.title} tail={` · ${formatDuration(type.durationMinutes)}`} />
                )
              }
              onChange={() => flow.pickType(undefined)}
            >
              <EventTypePicker flow={flow} />
            </Section>

            <Section
              n={2}
              title="Date and time"
              state={sectionState(slot !== undefined, type !== undefined)}
              summary={
                slot && (
                  <Summary
                    main={formatDate(new Date(slot.startsAt))}
                    tail={`, ${formatTime(slot.startsAt)}`}
                  />
                )
              }
              onChange={() => flow.pickSlot(undefined)}
            >
              <DateTimePicker flow={flow} />
            </Section>

            <Section n={3} title="Your details" state={sectionState(false, slot !== undefined)}>
              <DetailsForm flow={flow} />
            </Section>
          </>
        )}
      </div>
    </>
  );
}
