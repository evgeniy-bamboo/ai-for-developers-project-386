import { CircleAlert, Loader2 } from "lucide-react";
import { useId, useState } from "react";
import type { ReactNode } from "react";
import { Alert, AlertTitle } from "@/components/ui/alert.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Textarea } from "@/components/ui/textarea.tsx";
import { formatTime } from "@/lib/time.ts";
import { checkDetails } from "./details.ts";
import type { Details } from "./details.ts";
import type { useBookingFlow } from "./use-booking-flow.ts";

/** Section 3: the Guest's details. Limit messages appear after the first submit. */
export function DetailsForm({ flow }: { flow: ReturnType<typeof useBookingFlow> }) {
  const id = useId();
  const [submitted, setSubmitted] = useState(false);
  const { details, slot } = flow;
  const errors = submitted ? checkDetails(details) : {};
  const field = (name: keyof Details) => ({
    id: `${id}-${name}`,
    value: details[name],
    onChange: (event: { target: { value: string } }) =>
      flow.setDetails({ ...details, [name]: event.target.value }),
    "aria-invalid": errors[name] === undefined ? undefined : true,
    "aria-describedby": errors[name] === undefined ? undefined : `${id}-${name}-error`,
  });

  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        setSubmitted(true);
        if (Object.keys(checkDetails(details)).length === 0) flow.submit();
      }}
    >
      {flow.formError && (
        <Alert variant="destructive">
          <CircleAlert aria-hidden="true" />
          <AlertTitle>{flow.formError}</AlertTitle>
        </Alert>
      )}
      <Field id={`${id}-email`} label="Email" error={errors.email}>
        <Input type="email" autoComplete="email" {...field("email")} />
      </Field>
      <Field id={`${id}-name`} label="Name" error={errors.name}>
        <Input autoComplete="name" {...field("name")} />
      </Field>
      <Field id={`${id}-notes`} label="Notes (optional)" error={errors.notes}>
        <Textarea rows={3} {...field("notes")} />
      </Field>
      <Button type="submit" size="lg" className="self-start" disabled={flow.submitting}>
        {flow.submitting ? (
          <>
            <Loader2 className="animate-spin" aria-hidden="true" /> Booking…
          </>
        ) : (
          slot && `Book ${formatTime(slot.startsAt)}`
        )}
      </Button>
    </form>
  );
}

function Field({
  id,
  label,
  error,
  children,
}: {
  id: string;
  label: string;
  error: string | undefined;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      {children}
      {error && (
        <p id={`${id}-error`} className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
