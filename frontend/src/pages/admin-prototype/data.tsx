// PROTOTYPE — throwaway. Queries, mutations and the event type form every variant shares.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertCircle, RotateCw } from "lucide-react";
import { createContext, type ReactNode, use, useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Textarea } from "@/components/ui/textarea.tsx";
import {
  ApiError,
  bookingsList,
  type EventType,
  type EventTypeInput,
  errorText,
  eventTypesCreate,
  eventTypesDelete,
  eventTypesList,
  eventTypesUpdate,
  type Scenario,
  validate,
} from "./mock.ts";

export const ControlsContext = createContext<{
  scenario: Scenario;
  consumeScenario: () => void;
  log: (line: string) => void;
}>({ scenario: "ok", consumeScenario: () => {}, log: () => {} });

const typesKey = ["eventTypes"];
export const useEventTypes = () => useQuery({ queryKey: typesKey, queryFn: eventTypesList });
export const useBookings = () => useQuery({ queryKey: ["bookings"], queryFn: bookingsList });

function useScenario() {
  const c = use(ControlsContext);
  return () => {
    const s = c.scenario;
    c.consumeScenario();
    return s;
  };
}

export type SaveVars = { id?: string; input: EventTypeInput };

/** Pessimistic by default; `optimistic` writes the cache first and rolls back on error. */
export function useSaveEventType({ optimistic = false } = {}) {
  const qc = useQueryClient();
  const take = useScenario();
  const { log } = use(ControlsContext);
  return useMutation({
    mutationFn: ({ id, input }: SaveVars) => {
      const s = take();
      log(`${id ? "eventTypesUpdate" : "eventTypesCreate"} → ${s}`);
      return id ? eventTypesUpdate(id, input, s) : eventTypesCreate(input, s);
    },
    onMutate: async ({ id, input }) => {
      if (!optimistic) return undefined;
      await qc.cancelQueries({ queryKey: typesKey });
      const prev = qc.getQueryData<EventType[]>(typesKey);
      const draft: EventType = { id: id ?? `pending-${crypto.randomUUID()}`, ...input };
      qc.setQueryData<EventType[]>(typesKey, (old = []) =>
        id ? old.map((t) => (t.id === id ? draft : t)) : [...old, draft],
      );
      return { prev };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(typesKey, ctx.prev);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: typesKey }),
  });
}

export function useDeleteEventType({ optimistic = false } = {}) {
  const qc = useQueryClient();
  const take = useScenario();
  const { log } = use(ControlsContext);
  return useMutation({
    mutationFn: (id: string) => {
      const s = take();
      log(`eventTypesDelete → ${s}`);
      return eventTypesDelete(id, s);
    },
    onMutate: async (id) => {
      if (!optimistic) return undefined;
      await qc.cancelQueries({ queryKey: typesKey });
      const prev = qc.getQueryData<EventType[]>(typesKey);
      qc.setQueryData<EventType[]>(typesKey, (old = []) => old.filter((t) => t.id !== id));
      return { prev };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(typesKey, ctx.prev);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: typesKey }),
  });
}

export const isNotFound = (e: unknown) =>
  e instanceof ApiError && e.code === "event_type_not_found";

export function LoadError({ what, onRetry }: { what: string; onRetry: () => void }) {
  return (
    <Alert variant="destructive">
      <AlertCircle />
      <AlertTitle>Could not load {what}.</AlertTitle>
      <AlertDescription className="flex items-center gap-2">
        Check your connection and try again.
        <Button size="sm" variant="outline" onClick={onRetry}>
          <RotateCw /> Retry
        </Button>
      </AlertDescription>
    </Alert>
  );
}

export function ErrorAlert({ error }: { error: unknown }) {
  return (
    <Alert variant="destructive">
      <AlertCircle />
      <AlertDescription>{errorText(error)}</AlertDescription>
    </Alert>
  );
}

export type DurationField = (p: {
  id: string;
  value: number;
  onChange: (v: number) => void;
  invalid: boolean;
}) => ReactNode;

const empty: EventTypeInput = { title: "", description: "", durationMinutes: 30 };

/**
 * Field errors appear after the first submit, then update live. The server error (if any) shows
 * above the buttons. Values live here, so they survive a failed request while the form is mounted.
 */
export function EventTypeForm({
  initial,
  durationField,
  pending,
  serverError,
  submitLabel,
  onSubmit,
  onCancel,
  extra,
}: {
  initial?: EventTypeInput;
  durationField: DurationField;
  pending: boolean;
  serverError?: unknown;
  submitLabel: string;
  onSubmit: (v: EventTypeInput) => void;
  onCancel?: () => void;
  extra?: ReactNode;
}) {
  const [v, setV] = useState<EventTypeInput>(() => ({ ...empty, ...initial }));
  const [tried, setTried] = useState(false);
  const errors = tried ? validate(v) : {};
  const id = useState(() => crypto.randomUUID().slice(0, 8))[0];
  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        setTried(true);
        if (Object.keys(validate(v)).length === 0) onSubmit(v);
      }}
    >
      <div className="flex flex-col gap-1.5">
        <div className="flex justify-between text-sm">
          <label htmlFor={`${id}-title`} className="font-medium">
            Title
          </label>
          <span className="text-xs text-muted-foreground">{v.title.length}/100</span>
        </div>
        <Input
          id={`${id}-title`}
          value={v.title}
          aria-invalid={!!errors.title}
          onChange={(e) => setV({ ...v, title: e.target.value })}
        />
        {errors.title && <p className="text-xs text-destructive">{errors.title}</p>}
      </div>
      <div className="flex flex-col gap-1.5">
        <div className="flex justify-between text-sm">
          <label htmlFor={`${id}-desc`} className="font-medium">
            Description <span className="font-normal text-muted-foreground">(optional)</span>
          </label>
          <span className="text-xs text-muted-foreground">{v.description?.length ?? 0}/1000</span>
        </div>
        <Textarea
          id={`${id}-desc`}
          rows={3}
          value={v.description}
          aria-invalid={!!errors.description}
          onChange={(e) => setV({ ...v, description: e.target.value })}
        />
        {errors.description && <p className="text-xs text-destructive">{errors.description}</p>}
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${id}-dur`} className="text-sm font-medium">
          Duration
        </label>
        {durationField({
          id: `${id}-dur`,
          value: v.durationMinutes,
          onChange: (d) => setV({ ...v, durationMinutes: d }),
          invalid: !!errors.durationMinutes,
        })}
        {errors.durationMinutes && (
          <p className="text-xs text-destructive">{errors.durationMinutes}</p>
        )}
      </div>
      {serverError !== undefined && serverError !== null && <ErrorAlert error={serverError} />}
      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : submitLabel}
        </Button>
        {onCancel && (
          <Button type="button" variant="ghost" onClick={onCancel} disabled={pending}>
            Cancel
          </Button>
        )}
        {extra}
      </div>
    </form>
  );
}
