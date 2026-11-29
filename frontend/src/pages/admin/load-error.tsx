import { CircleAlert, RotateCw } from "lucide-react";
import { Alert, AlertTitle } from "@/components/ui/alert.tsx";
import { Button } from "@/components/ui/button.tsx";
import { errorText } from "./event-type-input.ts";

/** A section's list failed to load. Each section has its own, so the others stay usable. */
export function LoadError({ what, onRetry }: { what: string; onRetry: () => void }) {
  return (
    <Alert variant="destructive">
      <CircleAlert aria-hidden="true" />
      <AlertTitle className="flex flex-wrap items-center justify-between gap-2">
        Could not load {what}.
        <Button size="sm" variant="outline" onClick={onRetry}>
          <RotateCw aria-hidden="true" /> Retry
        </Button>
      </AlertTitle>
    </Alert>
  );
}

/** A failed save or delete, in place. */
export function ErrorAlert({ error }: { error: unknown }) {
  return (
    <Alert variant="destructive">
      <CircleAlert aria-hidden="true" />
      <AlertTitle className="font-normal">{errorText(error)}</AlertTitle>
    </Alert>
  );
}
