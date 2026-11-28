// PROTOTYPE — Variant A: two stacked tables. Create/edit in a dialog, duration from a dropdown,
// delete behind a confirmation dialog. Pessimistic: the list changes only after the server answers.
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog.tsx";
import { Badge } from "@/components/ui/badge.tsx";
import { Button } from "@/components/ui/button.tsx";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog.tsx";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table.tsx";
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
  durations,
  type EventType,
  fmtDate,
  fmtDateTime,
  fmtDuration,
  fmtTime,
  isInProgress,
} from "./mock.ts";

export const name = "Tables + dialogs";

const items = durations.map((d) => ({ value: d, label: fmtDuration(d) }));
export const DurationSelect: DurationField = ({ id, value, onChange, invalid }) => (
  <Select items={items} value={value} onValueChange={(v) => v !== null && onChange(v)}>
    <SelectTrigger id={id} aria-invalid={invalid} className="w-40">
      <SelectValue />
    </SelectTrigger>
    <SelectContent>
      {items.map((i) => (
        <SelectItem key={i.value} value={i.value}>
          {i.label}
        </SelectItem>
      ))}
    </SelectContent>
  </Select>
);

function SkeletonRows({ cols }: { cols: number }) {
  return Array.from({ length: 3 }, (_, r) => (
    <TableRow key={r}>
      {Array.from({ length: cols }, (_cell, c) => (
        <TableCell key={c}>
          <Skeleton className="h-4 w-full" />
        </TableCell>
      ))}
    </TableRow>
  ));
}

function Bookings() {
  const q = useBookings();
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold">
        Upcoming bookings{" "}
        {q.data && <span className="text-muted-foreground">({q.data.length})</span>}
      </h2>
      {q.isError ? (
        <LoadError what="bookings" onRetry={() => void q.refetch()} />
      ) : (
        <div className="rounded-xl border bg-background">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>When</TableHead>
                <TableHead>Event type</TableHead>
                <TableHead>Guest</TableHead>
                <TableHead>Notes</TableHead>
                <TableHead className="text-right">Booked</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {q.isPending && <SkeletonRows cols={5} />}
              {q.data?.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} className="py-8 text-center text-muted-foreground">
                    No upcoming bookings.
                  </TableCell>
                </TableRow>
              )}
              {q.data?.map((b) => (
                <TableRow key={b.id}>
                  <TableCell className="whitespace-nowrap">
                    <div className="font-medium">{fmtDate(b.startsAt)}</div>
                    <div className="text-muted-foreground">
                      {fmtTime(b.startsAt)} · {fmtDuration(b.eventType.durationMinutes)}
                    </div>
                    {isInProgress(b) && <Badge className="mt-1">In progress</Badge>}
                  </TableCell>
                  <TableCell>{b.eventType.title}</TableCell>
                  <TableCell>
                    <div>{b.name}</div>
                    <div className="text-muted-foreground">{b.email}</div>
                  </TableCell>
                  <TableCell className="max-w-64 truncate text-muted-foreground" title={b.notes}>
                    {b.notes ?? "—"}
                  </TableCell>
                  <TableCell className="text-right whitespace-nowrap text-muted-foreground">
                    {fmtDateTime(b.createdAt)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </section>
  );
}

type Editing = { mode: "create" } | { mode: "edit"; type: EventType };

function EventTypes() {
  const q = useEventTypes();
  const save = useSaveEventType();
  const del = useDeleteEventType();
  const [editing, setEditing] = useState<Editing | null>(null);
  const [deleting, setDeleting] = useState<EventType | null>(null);
  const [notice, setNotice] = useState<unknown>(null);

  const open = (e: Editing) => {
    save.reset();
    setNotice(null);
    setEditing(e);
  };

  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Event types</h2>
        <Button onClick={() => open({ mode: "create" })}>
          <Plus /> New event type
        </Button>
      </div>
      {notice !== null && <ErrorAlert error={notice} />}
      {q.isError ? (
        <LoadError what="event types" onRetry={() => void q.refetch()} />
      ) : (
        <div className="rounded-xl border bg-background">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Title</TableHead>
                <TableHead>Description</TableHead>
                <TableHead>Duration</TableHead>
                <TableHead className="w-24" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {q.isPending && <SkeletonRows cols={4} />}
              {q.data?.length === 0 && (
                <TableRow>
                  <TableCell colSpan={4} className="py-8 text-center text-muted-foreground">
                    No event types yet. Guests cannot book until you add one.
                  </TableCell>
                </TableRow>
              )}
              {q.data?.map((t) => (
                <TableRow key={t.id}>
                  <TableCell className="font-medium">{t.title}</TableCell>
                  <TableCell
                    className="max-w-80 truncate text-muted-foreground"
                    title={t.description}
                  >
                    {t.description ?? "—"}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    {fmtDuration(t.durationMinutes)}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      aria-label={`Edit ${t.title}`}
                      onClick={() => open({ mode: "edit", type: t })}
                    >
                      <Pencil />
                    </Button>
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      aria-label={`Delete ${t.title}`}
                      onClick={() => {
                        del.reset();
                        setNotice(null);
                        setDeleting(t);
                      }}
                    >
                      <Trash2 />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <Dialog
        open={editing !== null}
        onOpenChange={(o) => !o && !save.isPending && setEditing(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editing?.mode === "edit" ? "Edit event type" : "New event type"}
            </DialogTitle>
            <DialogDescription>
              {editing?.mode === "edit"
                ? "Changes apply to new bookings only. Existing bookings keep their details."
                : "Guests see the title, description and duration."}
            </DialogDescription>
          </DialogHeader>
          {editing && (
            <EventTypeForm
              key={editing.mode === "edit" ? editing.type.id : "new"}
              initial={editing.mode === "edit" ? editing.type : undefined}
              durationField={DurationSelect}
              pending={save.isPending}
              serverError={save.error}
              submitLabel={editing.mode === "edit" ? "Save" : "Create"}
              onCancel={() => setEditing(null)}
              onSubmit={(input) =>
                save.mutate(
                  { id: editing.mode === "edit" ? editing.type.id : undefined, input },
                  {
                    onSuccess: () => setEditing(null),
                    onError: (e) => {
                      if (isNotFound(e)) {
                        setEditing(null);
                        setNotice(e);
                      }
                    },
                  },
                )
              }
            />
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={deleting !== null}
        onOpenChange={(o) => !o && !del.isPending && setDeleting(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete “{deleting?.title}”?</AlertDialogTitle>
            <AlertDialogDescription>
              Guests can no longer book it. Existing bookings stay and keep their details.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {del.error && <ErrorAlert error={del.error} />}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={del.isPending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={del.isPending}
              onClick={() =>
                deleting &&
                del.mutate(deleting.id, {
                  onSuccess: () => setDeleting(null),
                  // Already gone is what the Admin wanted: close quietly, the list refetches.
                  onError: (e) => isNotFound(e) && setDeleting(null),
                })
              }
            >
              {del.isPending ? "Deleting…" : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}

export function VariantA() {
  return (
    <div className="flex flex-col gap-10">
      <h1 className="text-3xl font-bold">Admin</h1>
      <Bookings />
      <EventTypes />
    </div>
  );
}
