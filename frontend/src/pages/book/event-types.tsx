import { CalendarX2, CircleAlert } from "lucide-react";
import { Link } from "react-router";
import { Alert, AlertTitle } from "@/components/ui/alert.tsx";
import { Button, buttonVariants } from "@/components/ui/button.tsx";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty.tsx";
import type { EventType } from "@/generated/types.gen.ts";
import { formatDuration } from "@/lib/duration.ts";
import { Spinner } from "./section.tsx";
import type { useBookingFlow } from "./use-booking-flow.ts";

/** Section 1: the Event types to choose from. */
export function EventTypePicker({ flow }: { flow: ReturnType<typeof useBookingFlow> }) {
  const { eventTypes } = flow;
  if (eventTypes.isPending) return <Spinner label="Loading event types…" />;
  if (eventTypes.isError) {
    return (
      <Alert variant="destructive">
        <CircleAlert aria-hidden="true" />
        <AlertTitle className="flex flex-wrap items-center justify-between gap-2">
          Could not load the event types.
          <Button variant="outline" size="sm" onClick={() => void eventTypes.refetch()}>
            Retry
          </Button>
        </AlertTitle>
      </Alert>
    );
  }
  if (eventTypes.data.length === 0) return <NoEventTypes />;

  return (
    <div className="flex flex-col gap-2">
      {eventTypes.data.map((eventType) => (
        <EventTypeOption
          key={eventType.id}
          eventType={eventType}
          checked={eventType.id === flow.picks.typeId}
          onPick={() => flow.pickType(eventType.id)}
        />
      ))}
    </div>
  );
}

function EventTypeOption({
  eventType,
  checked,
  onPick,
}: {
  eventType: EventType;
  checked: boolean;
  onPick: () => void;
}) {
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-lg border p-3 hover:bg-muted/50 has-focus-visible:ring-3 has-focus-visible:ring-ring/50">
      <input
        type="radio"
        name="event-type"
        className="mt-1 accent-primary"
        checked={checked}
        onChange={onPick}
      />
      <span className="min-w-0 flex-1">
        <span className="font-medium">{eventType.title}</span>
        {eventType.description && (
          <span className="block text-sm whitespace-pre-line text-muted-foreground">
            {eventType.description}
          </span>
        )}
      </span>
      <span className="shrink-0 text-sm text-muted-foreground">
        {formatDuration(eventType.durationMinutes)}
      </span>
    </label>
  );
}

function NoEventTypes() {
  return (
    <Empty className="border">
      <EmptyHeader>
        <CalendarX2 className="size-8 text-muted-foreground" aria-hidden="true" />
        <EmptyTitle className="text-base">No calls to book yet</EmptyTitle>
        <EmptyDescription>
          There are no event types right now. Please check back later.
        </EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Link to="/" className={buttonVariants({ variant: "outline" })}>
          Back to home
        </Link>
      </EmptyContent>
    </Empty>
  );
}
