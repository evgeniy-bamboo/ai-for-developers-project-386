// PROTOTYPE — Variant B, the winner (with picks from A): two columns. Bookings as a day-by-day
// agenda; event types as cards that turn into a form in place. Duration from a dropdown (as in A).
// Delete asks inside the card. Pessimistic: the form or the confirmation stays open, shows
// "Saving…"/"Deleting…" and any error, and the list changes only after the server answers.
import { Clock, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Card, CardContent } from "@/components/ui/card.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import {
  ErrorAlert,
  EventTypeForm,
  isNotFound,
  LoadError,
  useBookings,
  useDeleteEventType,
  useEventTypes,
  useSaveEventType,
} from "./data.tsx";
import {
  type Booking,
  type EventTypeInput,
  fmtDateTime,
  fmtDayHeading,
  fmtDuration,
  fmtTime,
  isInProgress,
} from "./mock.ts";
import { DurationSelect } from "./variant-a.tsx";

export const name = "Agenda + inline cards (chosen)";

function groupByDay(bs: Booking[]): [string, Booking[]][] {
  const m = new Map<string, Booking[]>();
  for (const b of bs) {
    const k = fmtDayHeading(b.startsAt);
    m.set(k, [...(m.get(k) ?? []), b]);
  }
  return [...m];
}

function Agenda() {
  const q = useBookings();
  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-lg font-semibold">Upcoming bookings</h2>
      {q.isError && <LoadError what="bookings" onRetry={() => void q.refetch()} />}
      {q.isPending &&
        Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-20 w-full" />)}
      {q.data?.length === 0 && (
        <p className="rounded-xl border border-dashed p-8 text-center text-muted-foreground">
          Nothing booked yet. New bookings show up here.
        </p>
      )}
      {q.data &&
        groupByDay(q.data).map(([day, bs]) => (
          <div key={day} className="flex flex-col gap-2">
            <h3 className="text-sm font-medium text-muted-foreground">{day}</h3>
            <ol className="flex flex-col divide-y rounded-xl border bg-background">
              {bs.map((b) => (
                <li key={b.id} className="grid grid-cols-[5.5rem_1fr] gap-3 p-3">
                  <div className="text-sm">
                    <div className="font-semibold tabular-nums">{fmtTime(b.startsAt)}</div>
                    <div className="text-muted-foreground tabular-nums">{fmtTime(b.endsAt)}</div>
                  </div>
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium">{b.eventType.title}</span>
                      <span className="text-xs text-muted-foreground">
                        {fmtDuration(b.eventType.durationMinutes)}
                      </span>
                      {isInProgress(b) && <Badge>In progress</Badge>}
                    </div>
                    <div className="truncate text-sm">
                      {b.name} · <span className="text-muted-foreground">{b.email}</span>
                    </div>
                    {b.notes && (
                      <p className="text-sm whitespace-pre-wrap text-muted-foreground">{b.notes}</p>
                    )}
                    <div className="text-xs text-muted-foreground">
                      Booked {fmtDateTime(b.createdAt)}
                    </div>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        ))}
    </section>
  );
}

/** `"new"` or the id of the event type being edited. */
type Editing = { key: string };

function TypeCards() {
  const q = useEventTypes();
  const save = useSaveEventType();
  const del = useDeleteEventType();
  const [editing, setEditing] = useState<Editing | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [banner, setBanner] = useState<unknown>(null);
  const busy = save.isPending || del.isPending;

  const open = (key: string) => {
    save.reset();
    setBanner(null);
    setConfirming(null);
    setEditing({ key });
  };

  const submit = (key: string, input: EventTypeInput) =>
    save.mutate(
      { id: key === "new" ? undefined : key, input },
      {
        onSuccess: () => setEditing(null),
        // Deleted elsewhere: nothing left to edit. Close, say so; the list refetches.
        onError: (e) => {
          if (isNotFound(e)) {
            setEditing(null);
            setBanner(e);
          }
        },
      },
    );

  const form = (key: string, initial?: EventTypeInput) => (
    <Card>
      <CardContent>
        <EventTypeForm
          key={key}
          initial={initial}
          durationField={DurationSelect}
          pending={save.isPending}
          serverError={save.error}
          submitLabel={key === "new" ? "Add" : "Save"}
          onCancel={() => setEditing(null)}
          onSubmit={(v) => submit(key, v)}
        />
      </CardContent>
    </Card>
  );

  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold">Event types</h2>
      {banner !== null && <ErrorAlert error={banner} />}
      {q.isError && <LoadError what="event types" onRetry={() => void q.refetch()} />}
      {q.isPending &&
        Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-24 w-full" />)}
      {q.data &&
        (editing?.key === "new" ? (
          form("new")
        ) : (
          <button
            type="button"
            disabled={busy}
            onClick={() => open("new")}
            className="flex items-center justify-center gap-2 rounded-xl border border-dashed p-4 text-sm text-muted-foreground hover:bg-muted"
          >
            <Plus className="size-4" /> Add event type
          </button>
        ))}
      {q.data?.length === 0 && editing?.key !== "new" && (
        <p className="text-sm text-muted-foreground">
          No event types yet. Guests cannot book until you add one.
        </p>
      )}
      {q.data?.map((t) => {
        if (editing?.key === t.id) return <div key={t.id}>{form(t.id, t)}</div>;
        return (
          <Card key={t.id}>
            <CardContent className="flex flex-col gap-2">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-medium break-words">{t.title}</div>
                  <div className="flex items-center gap-1 text-xs text-muted-foreground">
                    <Clock className="size-3" /> {fmtDuration(t.durationMinutes)}
                  </div>
                </div>
                {confirming !== t.id && (
                  <div className="flex shrink-0">
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      aria-label={`Edit ${t.title}`}
                      disabled={busy}
                      onClick={() => open(t.id)}
                    >
                      <Pencil />
                    </Button>
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      aria-label={`Delete ${t.title}`}
                      disabled={busy}
                      onClick={() => {
                        del.reset();
                        setBanner(null);
                        setEditing(null);
                        setConfirming(t.id);
                      }}
                    >
                      <Trash2 />
                    </Button>
                  </div>
                )}
              </div>
              {t.description && (
                <p className="line-clamp-3 text-sm text-muted-foreground">{t.description}</p>
              )}
              {confirming === t.id && (
                <div className="flex flex-col gap-2 rounded-lg bg-destructive/10 p-2 text-sm">
                  Delete this event type? Existing bookings keep their details.
                  {del.error && <ErrorAlert error={del.error} />}
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="destructive"
                      disabled={del.isPending}
                      onClick={() =>
                        del.mutate(t.id, {
                          onSuccess: () => setConfirming(null),
                          // Already gone is what the Admin wanted: close quietly.
                          onError: (e) => isNotFound(e) && setConfirming(null),
                        })
                      }
                    >
                      {del.isPending ? "Deleting…" : "Delete"}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={del.isPending}
                      onClick={() => setConfirming(null)}
                    >
                      Keep
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        );
      })}
    </section>
  );
}

export function VariantB() {
  return (
    <div className="flex flex-col gap-8">
      <h1 className="text-3xl font-bold">Admin</h1>
      <div className="grid gap-8 lg:grid-cols-[1fr_20rem]">
        <Agenda />
        <TypeCards />
      </div>
    </div>
  );
}
