import { CircleCheck } from "lucide-react";
import { Button } from "@/components/ui/button.tsx";
import type { Booking } from "@/generated/types.gen.ts";
import { formatDuration } from "@/lib/duration.ts";
import { formatDate, formatTime } from "@/lib/time.ts";

/** Replaces the booking page once the Slot is booked. */
export function Confirmation({ booking, onRestart }: { booking: Booking; onRestart: () => void }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl bg-card p-5 py-8 text-center ring-1 ring-foreground/10">
      <CircleCheck className="size-10 text-green-600" aria-hidden="true" />
      <h2 className="text-xl font-semibold">You are booked</h2>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-left text-sm">
        <dt className="text-muted-foreground">What</dt>
        <dd>
          {booking.eventType.title} · {formatDuration(booking.eventType.durationMinutes)}
        </dd>
        <dt className="text-muted-foreground">When</dt>
        <dd>
          {formatDate(new Date(booking.startsAt))}, {formatTime(booking.startsAt)}–
          {formatTime(booking.endsAt)}
        </dd>
        <dt className="text-muted-foreground">Who</dt>
        <dd>
          {booking.name} ({booking.email})
        </dd>
        {booking.notes && (
          <>
            <dt className="text-muted-foreground">Notes</dt>
            <dd className="whitespace-pre-wrap">{booking.notes}</dd>
          </>
        )}
      </dl>
      <Button variant="outline" onClick={onRestart}>
        Book another call
      </Button>
    </div>
  );
}
