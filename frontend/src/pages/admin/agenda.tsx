import { useQuery } from "@tanstack/react-query";
import { useId } from "react";
import { Badge } from "@/components/ui/badge.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { bookingsListOptions } from "@/generated/@tanstack/react-query.gen.ts";
import type { Booking } from "@/generated/types.gen.ts";
import { formatDuration } from "@/lib/duration.ts";
import { formatDate, formatDateTime, formatTime } from "@/lib/time.ts";
import { groupBookingsByDay, isInProgress } from "./agenda.ts";
import type { AgendaDay } from "./agenda.ts";
import { LoadError } from "./load-error.tsx";

/** The Upcoming bookings, grouped by the browser's local date, earliest first. */
export function BookingsSection() {
  const headingId = useId();
  const bookings = useQuery(bookingsListOptions());
  // "Today" and "In progress" are as of the last fetch, like the list itself.
  const now = new Date(bookings.dataUpdatedAt);

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-3">
      <h2 id={headingId} className="text-lg font-semibold">
        Upcoming bookings
      </h2>
      {bookings.isPending && (
        <>
          <span className="sr-only">Loading bookings…</span>
          {[0, 1, 2].map((key) => (
            <Skeleton key={key} className="h-20 w-full" />
          ))}
        </>
      )}
      {bookings.isError && <LoadError what="bookings" onRetry={() => void bookings.refetch()} />}
      {bookings.isSuccess && bookings.data.length === 0 && (
        <p className="rounded-xl border border-dashed p-6 text-sm text-muted-foreground">
          Nothing booked yet. New bookings show up here.
        </p>
      )}
      {bookings.isSuccess &&
        groupBookingsByDay(bookings.data, now).map((day) => (
          <AgendaGroup key={day.key} day={day} now={now} />
        ))}
    </section>
  );
}

function AgendaGroup({ day, now }: { day: AgendaDay; now: Date }) {
  return (
    <div className="flex flex-col gap-2">
      <h3 className="text-sm font-semibold">
        {day.relative && <>{day.relative} · </>}
        <span className={day.relative && "font-normal text-muted-foreground"}>
          {formatDate(day.date)}
        </span>
      </h3>
      <ol className="divide-y rounded-xl border bg-background">
        {day.bookings.map((booking) => (
          <AgendaItem key={booking.id} booking={booking} inProgress={isInProgress(booking, now)} />
        ))}
      </ol>
    </div>
  );
}

function AgendaItem({ booking, inProgress }: { booking: Booking; inProgress: boolean }) {
  return (
    <li className="grid grid-cols-[5.5rem_1fr] gap-3 p-3 text-sm">
      <div className="tabular-nums">
        <div className="font-semibold">{formatTime(booking.startsAt)}</div>
        <div className="text-muted-foreground">{formatTime(booking.endsAt)}</div>
      </div>
      <div className="flex min-w-0 flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium break-words">{booking.eventType.title}</span>
          <span className="text-muted-foreground">
            {formatDuration(booking.eventType.durationMinutes)}
          </span>
          {inProgress && <Badge>In progress</Badge>}
        </div>
        <div className="truncate">
          {booking.name} · {booking.email}
        </div>
        {booking.notes && (
          <p className="break-words whitespace-pre-wrap text-muted-foreground">{booking.notes}</p>
        )}
        <div className="text-xs text-muted-foreground">
          Booked {formatDateTime(booking.createdAt)}
        </div>
      </div>
    </li>
  );
}
