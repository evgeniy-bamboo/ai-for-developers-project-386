import { useSearchParams } from "react-router";
import type { Picks } from "./picks.ts";

const keys = [
  ["typeId", "type"],
  ["date", "date"],
  ["slot", "slot"],
] as const;

/**
 * The Guest's picks in the URL, `?type=&date=&slot=`, so reload and shared links keep them.
 * `set` replaces the history entry, so Back leaves the booking page.
 */
export function useUrlStore() {
  const [params, setParams] = useSearchParams();
  const picks: Picks = {};
  for (const [pick, param] of keys) {
    const value = params.get(param);
    if (value) picks[pick] = value;
  }

  return {
    picks,
    /** Writes all three picks; a missing one is removed from the URL. */
    set(next: Picks) {
      setParams(
        (current) => {
          for (const [pick, param] of keys) {
            const value = next[pick];
            if (value) current.set(param, value);
            else current.delete(param);
          }
          return current;
        },
        { replace: true },
      );
    },
  };
}
