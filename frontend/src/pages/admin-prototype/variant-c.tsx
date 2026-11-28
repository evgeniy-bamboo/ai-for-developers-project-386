// PROTOTYPE — Variant C: event types first, as a strip of tiles; a tile opens a side sheet with the
// form and a Delete button. Duration from a grid of chips. Delete has no confirmation: it waits
// 5 seconds behind an "Undo" toast, then calls the API. Saves are pessimistic and end in a toast.
// Bookings below as compact rows that expand for email, notes and created time.
import { ChevronDown, Plus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Badge } from "@/components/ui/badge.tsx";
import { Button } from "@/components/ui/button.tsx";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import {
  type DurationField,
  EventTypeForm,
  isNotFound,
  LoadError,
  useBookings,
  useDeleteEventType,
  useEventTypes,
  useSaveEventType,
} from "./data.tsx";
import {
  durations,
  type EventType,
  errorText,
  fmtDate,
  fmtDateTime,
  fmtDuration,
  fmtTime,
  isInProgress,
} from "./mock.ts";

export const name = "Tiles + sheet, undo delete";

const Chips: DurationField = ({ id, value, onChange }) => (
  <div id={id} className="grid grid-cols-4 gap-1.5">
    {durations.map((d) => (
      <label
        key={d}
        className={`cursor-pointer rounded-md border px-1 py-1.5 text-center text-xs tabular-nums has-focus-visible:ring-2 ${
          d === value ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted"
        }`}
      >
        <input
          type="radio"
          name={id}
          className="sr-only"
          checked={d === value}
          onChange={() => onChange(d)}
        />
        {fmtDuration(d)}
      </label>
    ))}
  </div>
);

type Toast = { text: string; tone: "ok" | "error"; undo?: () => void };

function useToast() {
  const [toast, setToast] = useState<Toast | null>(null);
  const timer = useRef<number>(undefined);
  const show = (t: Toast, ms = 4000) => {
    window.clearTimeout(timer.current);
    setToast(t);
    timer.current = window.setTimeout(() => setToast(null), ms);
  };
  const hide = () => {
    window.clearTimeout(timer.current);
    setToast(null);
  };
  const view = toast && (
    <output
      className={`fixed bottom-4 left-4 z-40 flex items-center gap-3 rounded-lg px-4 py-3 text-sm shadow-lg ${
        toast.tone === "error" ? "bg-destructive text-white" : "bg-foreground text-background"
      }`}
    >
      {toast.text}
      {toast.undo && (
        <button type="button" className="font-semibold underline" onClick={toast.undo}>
          Undo
        </button>
      )}
    </output>
  );
  return { show, hide, view };
}

type Editing = { mode: "create" } | { mode: "edit"; type: EventType };

function TypeStrip() {
  const q = useEventTypes();
  const save = useSaveEventType();
  const del = useDeleteEventType();
  const toast = useToast();
  const [editing, setEditing] = useState<Editing | null>(null);
  const [hidden, setHidden] = useState<string | null>(null);
  const deleteTimer = useRef<number>(undefined);
  useEffect(() => () => window.clearTimeout(deleteTimer.current), []);

  const scheduleDelete = (t: EventType) => {
    setEditing(null);
    setHidden(t.id);
    toast.show(
      {
        text: `Deleted “${t.title}”.`,
        tone: "ok",
        undo: () => {
          window.clearTimeout(deleteTimer.current);
          setHidden(null);
          toast.hide();
        },
      },
      5000,
    );
    deleteTimer.current = window.setTimeout(() => {
      del.mutate(t.id, {
        onSettled: () => setHidden(null),
        onError: (e) =>
          !isNotFound(e) &&
          toast.show({ text: `Could not delete: ${errorText(e)}`, tone: "error" }),
      });
    }, 5000);
  };

  const visible = q.data?.filter((t) => t.id !== hidden);

  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between">
        <h2 className="text-lg font-semibold">Event types</h2>
        <span className="text-sm text-muted-foreground">What guests can book</span>
      </div>
      {q.isError && <LoadError what="event types" onRetry={() => void q.refetch()} />}
      <div className="flex gap-3 overflow-x-auto pb-2">
        {q.isPending &&
          Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-24 w-44 shrink-0" />)}
        {visible?.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              save.reset();
              setEditing({ mode: "edit", type: t });
            }}
            className="flex h-24 w-44 shrink-0 flex-col justify-between rounded-xl border bg-background p-3 text-left hover:border-primary"
          >
            <span className="line-clamp-2 font-medium">{t.title}</span>
            <span className="text-2xl font-semibold tabular-nums">
              {fmtDuration(t.durationMinutes)}
            </span>
          </button>
        ))}
        {q.data && (
          <button
            type="button"
            onClick={() => {
              save.reset();
              setEditing({ mode: "create" });
            }}
            className="flex h-24 w-44 shrink-0 flex-col items-center justify-center gap-1 rounded-xl border border-dashed text-sm text-muted-foreground hover:bg-muted"
          >
            <Plus className="size-5" /> New event type
          </button>
        )}
      </div>
      {visible?.length === 0 && (
        <p className="text-sm text-muted-foreground">
          No event types yet. Guests cannot book until you add one.
        </p>
      )}

      <Sheet
        open={editing !== null}
        onOpenChange={(o) => !o && !save.isPending && setEditing(null)}
      >
        <SheetContent className="overflow-y-auto">
          <SheetHeader>
            <SheetTitle>
              {editing?.mode === "edit" ? editing.type.title : "New event type"}
            </SheetTitle>
            <SheetDescription>
              {editing?.mode === "edit"
                ? "Changes apply to new bookings only."
                : "Guests see the title, description and duration."}
            </SheetDescription>
          </SheetHeader>
          <div className="px-4 pb-4">
            {editing && (
              <EventTypeForm
                key={editing.mode === "edit" ? editing.type.id : "new"}
                initial={editing.mode === "edit" ? editing.type : undefined}
                durationField={Chips}
                pending={save.isPending}
                serverError={save.error}
                submitLabel={editing.mode === "edit" ? "Save" : "Create"}
                onSubmit={(input) =>
                  save.mutate(
                    { id: editing.mode === "edit" ? editing.type.id : undefined, input },
                    {
                      onSuccess: (t) => {
                        setEditing(null);
                        toast.show({ text: `Saved “${t.title}”.`, tone: "ok" });
                      },
                      onError: (e) => {
                        if (isNotFound(e)) {
                          setEditing(null);
                          toast.show({ text: errorText(e), tone: "error" });
                        }
                      },
                    },
                  )
                }
                extra={
                  editing.mode === "edit" && (
                    <Button
                      type="button"
                      variant="ghost"
                      className="ml-auto text-destructive"
                      disabled={save.isPending}
                      onClick={() => scheduleDelete(editing.type)}
                    >
                      Delete
                    </Button>
                  )
                }
              />
            )}
          </div>
        </SheetContent>
      </Sheet>
      {toast.view}
    </section>
  );
}

function BookingRows() {
  const q = useBookings();
  const [open, setOpen] = useState<string | null>(null);
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold">Upcoming bookings</h2>
      {q.isError && <LoadError what="bookings" onRetry={() => void q.refetch()} />}
      {q.isPending &&
        Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-10 w-full" />)}
      {q.data?.length === 0 && (
        <p className="py-6 text-center text-muted-foreground">No upcoming bookings.</p>
      )}
      {q.data && q.data.length > 0 && (
        <ul className="divide-y rounded-xl border bg-background text-sm">
          {q.data.map((b) => {
            const expanded = open === b.id;
            return (
              <li key={b.id}>
                <button
                  type="button"
                  aria-expanded={expanded}
                  onClick={() => setOpen(expanded ? null : b.id)}
                  className="grid w-full grid-cols-[8rem_6rem_1fr_auto] items-center gap-3 px-3 py-2.5 text-left hover:bg-muted/50"
                >
                  <span className="font-medium">{fmtDate(b.startsAt)}</span>
                  <span className="tabular-nums text-muted-foreground">
                    {fmtTime(b.startsAt)}–{fmtTime(b.endsAt)}
                  </span>
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="truncate">
                      {b.eventType.title} with <span className="font-medium">{b.name}</span>
                    </span>
                    {isInProgress(b) && <Badge>Now</Badge>}
                    {b.notes && !expanded && (
                      <span className="text-xs text-muted-foreground">· has notes</span>
                    )}
                  </span>
                  <ChevronDown
                    className={`size-4 text-muted-foreground transition ${expanded ? "rotate-180" : ""}`}
                  />
                </button>
                {expanded && (
                  <dl className="grid grid-cols-[6rem_1fr] gap-x-3 gap-y-1 bg-muted/30 px-3 py-3">
                    <dt className="text-muted-foreground">Email</dt>
                    <dd className="break-all">{b.email}</dd>
                    <dt className="text-muted-foreground">Duration</dt>
                    <dd>{fmtDuration(b.eventType.durationMinutes)}</dd>
                    <dt className="text-muted-foreground">Notes</dt>
                    <dd className="whitespace-pre-wrap">{b.notes ?? "—"}</dd>
                    <dt className="text-muted-foreground">Booked</dt>
                    <dd>{fmtDateTime(b.createdAt)}</dd>
                  </dl>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export function VariantC() {
  return (
    <div className="flex flex-col gap-10">
      <h1 className="text-3xl font-bold">Admin</h1>
      <TypeStrip />
      <BookingRows />
    </div>
  );
}
