import { useQuery } from "@tanstack/react-query";
import { Clock, Pencil, Plus, Trash2 } from "lucide-react";
import { useId, useState } from "react";
import { Button } from "@/components/ui/button.tsx";
import { Card, CardContent } from "@/components/ui/card.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { eventTypesListOptions } from "@/generated/@tanstack/react-query.gen.ts";
import type { EventType, EventTypeInput } from "@/generated/types.gen.ts";
import { formatDuration } from "@/lib/duration.ts";
import { EventTypeForm } from "./event-type-form.tsx";
import { isNotFound } from "./event-type-input.ts";
import { ErrorAlert, LoadError } from "./load-error.tsx";
import { useDeleteEventType, useSaveEventType } from "./use-event-type-mutations.ts";

/** What is open: the form for a new or an existing Event type, or a delete question. */
type Open = { kind: "form"; id?: string } | { kind: "delete"; id: string } | null;

/**
 * The Admin's Event types: cards in the server's order, edited in place. Saves and deletes are
 * pessimistic, and only one form or delete question is open at a time.
 */
export function EventTypesSection() {
  const headingId = useId();
  const eventTypes = useQuery(eventTypesListOptions());
  const save = useSaveEventType();
  const remove = useDeleteEventType();
  const [open, setOpen] = useState<Open>(null);
  // Set when a save finds the Event type gone: the form closed, so the message goes here.
  const [gone, setGone] = useState<unknown>(null);
  const busy = save.isPending || remove.isPending;

  const show = (next: Open) => {
    save.reset();
    remove.reset();
    setGone(null);
    setOpen(next);
  };

  const submit = (id: string | undefined, input: EventTypeInput) =>
    save.mutate(
      { id, input },
      {
        onSuccess: () => setOpen(null),
        onError: (error) => {
          if (!isNotFound(error)) return;
          setOpen(null);
          setGone(error);
        },
      },
    );

  const confirmDelete = (id: string) =>
    remove.mutate(
      { path: { id } },
      {
        onSuccess: () => setOpen(null),
        // Already gone is what the Admin asked for.
        onError: (error) => {
          if (isNotFound(error)) setOpen(null);
        },
      },
    );

  const form = (eventType?: EventType) => (
    <Card>
      <CardContent>
        <EventTypeForm
          initial={eventType}
          pending={save.isPending}
          error={save.error}
          submitLabel={eventType ? "Save" : "Add"}
          onSubmit={(input) => submit(eventType?.id, input)}
          onCancel={() => setOpen(null)}
        />
      </CardContent>
    </Card>
  );

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-3">
      <h2 id={headingId} className="text-lg font-semibold">
        Event types
      </h2>
      {gone !== null && <ErrorAlert error={gone} />}
      {eventTypes.isPending && (
        <>
          <span className="sr-only">Loading event types…</span>
          {[0, 1, 2].map((key) => (
            <Skeleton key={key} className="h-24 w-full" />
          ))}
        </>
      )}
      {eventTypes.isError && (
        <LoadError what="event types" onRetry={() => void eventTypes.refetch()} />
      )}
      {eventTypes.isSuccess && (
        <>
          {open?.kind === "form" && open.id === undefined ? (
            form()
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={() => show({ kind: "form" })}
              className="flex items-center justify-center gap-2 rounded-xl border border-dashed p-4 text-sm text-muted-foreground outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50"
            >
              <Plus className="size-4" aria-hidden="true" /> Add event type
            </button>
          )}
          {eventTypes.data.length === 0 && open?.kind !== "form" && (
            <p className="text-sm text-muted-foreground">
              No event types yet. Guests cannot book until you add one.
            </p>
          )}
          {eventTypes.data.map((eventType) =>
            open?.kind === "form" && open.id === eventType.id ? (
              <div key={eventType.id}>{form(eventType)}</div>
            ) : (
              <EventTypeCard
                key={eventType.id}
                eventType={eventType}
                busy={busy}
                confirming={open?.kind === "delete" && open.id === eventType.id}
                deleting={remove.isPending}
                deleteError={remove.error}
                onEdit={() => show({ kind: "form", id: eventType.id })}
                onDelete={() => show({ kind: "delete", id: eventType.id })}
                onConfirmDelete={() => confirmDelete(eventType.id)}
                onKeep={() => setOpen(null)}
              />
            ),
          )}
        </>
      )}
    </section>
  );
}

function EventTypeCard({
  eventType,
  busy,
  confirming,
  deleting,
  deleteError,
  onEdit,
  onDelete,
  onConfirmDelete,
  onKeep,
}: {
  eventType: EventType;
  busy: boolean;
  confirming: boolean;
  deleting: boolean;
  deleteError: unknown;
  onEdit: () => void;
  onDelete: () => void;
  onConfirmDelete: () => void;
  onKeep: () => void;
}) {
  const titleId = useId();
  return (
    <article aria-labelledby={titleId}>
      <Card>
        <CardContent className="flex flex-col gap-2">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h3 id={titleId} className="font-medium break-words">
                {eventType.title}
              </h3>
              <p className="flex items-center gap-1 text-xs text-muted-foreground">
                <Clock className="size-3" aria-hidden="true" />
                {formatDuration(eventType.durationMinutes)}
              </p>
            </div>
            {!confirming && (
              <div className="flex shrink-0">
                <Button
                  size="icon-sm"
                  variant="ghost"
                  aria-label={`Edit ${eventType.title}`}
                  disabled={busy}
                  onClick={onEdit}
                >
                  <Pencil aria-hidden="true" />
                </Button>
                <Button
                  size="icon-sm"
                  variant="ghost"
                  aria-label={`Delete ${eventType.title}`}
                  disabled={busy}
                  onClick={onDelete}
                >
                  <Trash2 aria-hidden="true" />
                </Button>
              </div>
            )}
          </div>
          {eventType.description && (
            <p className="line-clamp-3 text-sm break-words whitespace-pre-line text-muted-foreground">
              {eventType.description}
            </p>
          )}
          {confirming && (
            <div className="flex flex-col gap-2 rounded-lg bg-destructive/10 p-2 text-sm">
              <p>Delete this event type? Existing bookings keep their details.</p>
              {deleteError !== null && <ErrorAlert error={deleteError} />}
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="destructive"
                  disabled={deleting}
                  onClick={onConfirmDelete}
                >
                  {deleting ? "Deleting…" : "Delete"}
                </Button>
                <Button size="sm" variant="ghost" disabled={deleting} onClick={onKeep}>
                  Keep
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </article>
  );
}
