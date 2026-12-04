import { cn } from "cn";
import { Check, Loader2 } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button.tsx";

type SectionState = "open" | "done" | "locked";

/** Done once picked, else open when reachable, else locked. */
export function sectionState(done: boolean, reachable: boolean): SectionState {
  if (done) return "done";
  return reachable ? "open" : "locked";
}

/**
 * One numbered step of the booking page. Open shows its content; done collapses to a one-line
 * summary with "Change"; locked shows only the dimmed title.
 */
export function Section({
  n,
  title,
  state,
  summary,
  onChange,
  children,
}: {
  n: number;
  title: string;
  state: SectionState;
  summary?: ReactNode;
  onChange?: () => void;
  children?: ReactNode;
}) {
  return (
    <section
      aria-label={title}
      className={cn(
        "rounded-xl bg-card p-5 ring-1 ring-foreground/10",
        state === "locked" && "opacity-50",
      )}
    >
      <header className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span
          aria-hidden="true"
          className={cn(
            "flex size-7 shrink-0 items-center justify-center rounded-full text-sm font-semibold",
            state === "done" ? "bg-primary text-primary-foreground" : "bg-muted",
          )}
        >
          {state === "done" ? <Check className="size-4" /> : n}
        </span>
        <h2 className="font-semibold">{title}</h2>
        {state === "done" && (
          <>
            {/* Narrow screens: the summary takes its own line under the title, indented past the badge. */}
            <span className="order-last flex min-w-0 basis-full pl-10 text-sm whitespace-nowrap text-muted-foreground sm:order-none sm:flex-1 sm:basis-0 sm:pl-0">
              {summary}
            </span>
            <Button variant="link" size="sm" className="ml-auto" onClick={onChange}>
              Change
            </Button>
          </>
        )}
      </header>
      {state === "open" && <div className="mt-4">{children}</div>}
    </section>
  );
}

/**
 * A done section's summary: on a narrow screen `main` is cut with an ellipsis, `tail` stays whole.
 */
export function Summary({ main, tail }: { main: string; tail: string }) {
  return (
    <>
      <span className="truncate">{main}</span>
      {/* pre: a flex item drops the tail's leading space otherwise. */}
      <span className="shrink-0 whitespace-pre">{tail}</span>
    </>
  );
}

export function Spinner({ label = "Loading…" }: { label?: string }) {
  return (
    <output className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
      <Loader2 className="size-4 animate-spin" aria-hidden="true" /> {label}
    </output>
  );
}
