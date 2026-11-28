// PROTOTYPE — Variant B: two columns. Bookings as a day-by-day agenda; event types as cards that
// turn into a form in place. Duration by a −/+ stepper. Delete asks inside the card. Optimistic:
// the list changes at once and rolls back (reopening the form with the error) if the server refuses.
import { Clock, Minus, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Card, CardContent } from "@/components/ui/card.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import {
  type DurationField,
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

export const name = "Agenda + inline cards, optimistic";

const Stepper: DurationField = ({ id, value, onChange, invalid }) => (
  <div className="flex items-center gap-2">
    <Button
      type="button"
      size="icon"
      variant="outline"
      aria-label="15 minutes shorter"
      disabled={value <= 15}
      onClick={() => onChange(value - 15)}
    >
      <Minus />
    </Button>
    <output
      id={id}
      data-invalid={invalid || undefined}
      className="min-w-24 text-center text-sm font-medium tabular-nums"
    >
      {fmtDuration(value)}
    </output>
    <Button
      type="button"
      size="icon"
      variant="outline"
      aria-label="15 minutes longer"
      disabled={value >= 240}
      onClick={() => onChange(value + 15)}
    >
      <Plus />
    </Button>
  </div>
);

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

type Editing = { key: string; values?: EventTypeInput; error?: unknown };

function TypeCards() {
  const q = useEventTypes();
  const save = useSaveEventType({ optimistic: true });
  const del = useDeleteEventType({ optimistic: true });
  const [editing, setEditing] = useState<Editing | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [banner, setBanner] = useState<unknown>(null);

  const submit = (key: string, input: EventTypeInput) => {
    setEditing(null);
    setBanner(null);
    save.mutate(
      { id: key === "new" ? undefined : key, input },
      {
        onError: (e) =>
          isNotFound(e) ? setBanner(e) : setEditing({ key, values: input, error: e }),
      },
    );
  };

  const form = (key: string, initial?: EventTypeInput) => (
    <Card>
      <CardContent>
        <EventTypeForm
          key={key}
          initial={editing?.values ?? initial}
          durationField={Stepper}
          pending={false}
          serverError={editing?.error}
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
            onClick={() => {
              setBanner(null);
              setEditing({ key: "new" });
            }}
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
        const saving =
          t.id.startsWith("pending-") || (save.isPending && save.variables?.id === t.id);
        return (
          <Card key={t.id} className={saving ? "opacity-60" : undefined}>
            <CardContent className="flex flex-col gap-2">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-medium break-words">{t.title}</div>
                  <div className="flex items-center gap-1 text-xs text-muted-foreground">
                    <Clock className="size-3" /> {fmtDuration(t.durationMinutes)}
                    {saving && " · Saving…"}
                  </div>
                </div>
                {!saving && confirming !== t.id && (
                  <div className="flex shrink-0">
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      aria-label={`Edit ${t.title}`}
                      onClick={() => {
                        setBanner(null);
                        setEditing({ key: t.id });
                      }}
                    >
                      <Pencil />
                    </Button>
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      aria-label={`Delete ${t.title}`}
                      onClick={() => setConfirming(t.id)}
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
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={() => {
                        setConfirming(null);
                        setBanner(null);
                        del.mutate(t.id, {
                          onError: (e) => !isNotFound(e) && setBanner(e),
                        });
                      }}
                    >
                      Delete
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setConfirming(null)}>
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
