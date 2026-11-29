import assert from "node:assert/strict";
import { test } from "node:test";
import type { Slot } from "../../generated/types.gen.ts";
import { groupSlotsByLocalDate, splitByDayPart } from "./slots.ts";

// The Guest is in New York (UTC-4 in June); Date reads the zone when it is used.
process.env.TZ = "America/New_York";

function slot(startsAt: string): Slot {
  const endsAt = new Date(Date.parse(startsAt) + 30 * 60_000).toISOString();
  return { startsAt, endsAt };
}

test("groups Slots by the Guest's local date, keeping the server's order", () => {
  const slots = [
    slot("2026-06-02T13:00:00.000Z"),
    slot("2026-06-02T21:30:00.000Z"),
    // 22:00 on June 2 in New York.
    slot("2026-06-03T02:00:00.000Z"),
    // 00:00 on June 3 in New York.
    slot("2026-06-03T04:00:00.000Z"),
  ];

  const byDate = groupSlotsByLocalDate(slots);

  assert.deepEqual([...byDate.keys()], ["2026-06-02", "2026-06-03"]);
  assert.deepEqual(byDate.get("2026-06-02"), slots.slice(0, 3));
  assert.deepEqual(byDate.get("2026-06-03"), slots.slice(3));
});

test("groups no Slots into no dates", () => {
  assert.deepEqual([...groupSlotsByLocalDate([]).keys()], []);
});

test("splits Slots into morning and afternoon by local time", () => {
  // 09:00, 11:45, 12:00 and 17:30 in New York.
  const slots = ["13:00", "15:45", "16:00", "21:30"].map((time) =>
    slot(`2026-06-02T${time}:00.000Z`),
  );

  assert.deepEqual(splitByDayPart(slots), {
    morning: slots.slice(0, 2),
    afternoon: slots.slice(2),
  });
});

test("leaves a day part empty when it has no Slots", () => {
  const slots = [slot("2026-06-02T20:00:00.000Z")];

  assert.deepEqual(splitByDayPart(slots), { morning: [], afternoon: slots });
});
