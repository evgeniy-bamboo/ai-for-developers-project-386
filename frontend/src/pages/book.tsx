import { CircleAlert } from "lucide-react";
import { Alert, AlertTitle } from "@/components/ui/alert.tsx";
import { formatDuration } from "@/lib/duration.ts";
import { EventTypePicker } from "./book/event-types.tsx";
import { Section, sectionState } from "./book/section.tsx";
import { useBookingFlow } from "./book/use-booking-flow.ts";

export function BookPage() {
  const flow = useBookingFlow();
  const { type, notice } = flow;

  return (
    <>
      <title>Book a call · Call Calendar</title>
      <div className="mx-auto flex max-w-2xl flex-col gap-3">
        <h1 className="text-3xl font-bold">Book a call</h1>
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
          summary={type && `${type.title} · ${formatDuration(type.durationMinutes)}`}
          onChange={() => flow.pickType(undefined)}
        >
          <EventTypePicker flow={flow} />
        </Section>

        <Section n={2} title="Date and time" state={sectionState(false, type !== undefined)}>
          <p className="text-sm text-muted-foreground">Picking a date and time is coming soon.</p>
        </Section>

        <Section n={3} title="Your details" state={sectionState(false, false)} />
      </div>
    </>
  );
}
