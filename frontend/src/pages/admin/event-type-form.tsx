import { useId, useState } from "react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button.tsx";
import { Input } from "@/components/ui/input.tsx";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select.tsx";
import { Textarea } from "@/components/ui/textarea.tsx";
import type { EventType, EventTypeInput } from "@/generated/types.gen.ts";
import {
  defaultDurationMinutes,
  descriptionMaxLength,
  durationOptions,
  fieldErrors,
  titleMaxLength,
} from "./event-type-input.ts";
import { ErrorAlert } from "./load-error.tsx";

/**
 * Create or edit an Event type. Field errors appear after the first submit, then update as the
 * Admin types. The values live here, so they survive a failed request while the form is mounted.
 */
export function EventTypeForm({
  initial,
  pending,
  error,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  initial?: EventType;
  pending: boolean;
  /** The failed save, shown above the buttons. */
  error: unknown;
  submitLabel: string;
  onSubmit: (input: EventTypeInput) => void;
  onCancel: () => void;
}) {
  const [title, setTitle] = useState(initial?.title ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [durationMinutes, setDurationMinutes] = useState(
    initial?.durationMinutes ?? defaultDurationMinutes,
  );
  const [submitted, setSubmitted] = useState(false);
  const input = { title, description, durationMinutes };
  const errors = submitted ? fieldErrors(input) : {};
  const id = useId();

  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        setSubmitted(true);
        if (Object.keys(fieldErrors(input)).length === 0) onSubmit(input);
      }}
    >
      <Field
        id={`${id}-title`}
        label="Title"
        count={`${title.length}/${titleMaxLength}`}
        error={errors.title}
      >
        <Input
          id={`${id}-title`}
          value={title}
          aria-invalid={errors.title !== undefined}
          aria-describedby={errors.title && `${id}-title-error`}
          onChange={(event) => setTitle(event.target.value)}
        />
      </Field>
      <Field
        id={`${id}-description`}
        label="Description"
        optional
        count={`${description.length}/${descriptionMaxLength}`}
        error={errors.description}
      >
        <Textarea
          id={`${id}-description`}
          rows={3}
          value={description}
          aria-invalid={errors.description !== undefined}
          aria-describedby={errors.description && `${id}-description-error`}
          onChange={(event) => setDescription(event.target.value)}
        />
      </Field>
      <Field id={`${id}-duration`} label="Duration">
        <Select
          items={durationOptions}
          value={durationMinutes}
          onValueChange={(value) => {
            if (value !== null) setDurationMinutes(value);
          }}
        >
          <SelectTrigger id={`${id}-duration`} className="w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {durationOptions.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
      {error !== null && error !== undefined && <ErrorAlert error={error} />}
      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : submitLabel}
        </Button>
        <Button type="button" variant="ghost" disabled={pending} onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

function Field({
  id,
  label,
  optional = false,
  count,
  error,
  children,
}: {
  id: string;
  label: string;
  optional?: boolean;
  count?: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-2 text-sm">
        <label htmlFor={id} className="font-medium">
          {label}
          {optional && <span className="font-normal text-muted-foreground"> (optional)</span>}
        </label>
        {count !== undefined && (
          <span className="text-xs text-muted-foreground tabular-nums">{count}</span>
        )}
      </div>
      {children}
      {error !== undefined && (
        <p id={`${id}-error`} className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
