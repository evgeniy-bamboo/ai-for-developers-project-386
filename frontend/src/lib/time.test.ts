import assert from "node:assert/strict";
import { test } from "node:test";
import { groupByLocalDate } from "./time.ts";

// The browser is in New York (UTC-4 in June); Date reads the zone when it is used.
process.env.TZ = "America/New_York";

test("groups by the local date of the start, keeping the given order", () => {
  const items = [
    { startsAt: "2026-06-02T13:00:00.000Z" },
    { startsAt: "2026-06-02T21:30:00.000Z" },
    // 22:00 on June 2 in New York.
    { startsAt: "2026-06-03T02:00:00.000Z" },
    // 00:00 on June 3 in New York.
    { startsAt: "2026-06-03T04:00:00.000Z" },
  ];

  const byDate = groupByLocalDate(items);

  assert.deepEqual([...byDate.keys()], ["2026-06-02", "2026-06-03"]);
  assert.deepEqual(byDate.get("2026-06-02"), items.slice(0, 3));
  assert.deepEqual(byDate.get("2026-06-03"), items.slice(3));
});

test("groups nothing into no dates", () => {
  assert.deepEqual([...groupByLocalDate([]).keys()], []);
});
