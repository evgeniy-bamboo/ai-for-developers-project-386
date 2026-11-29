import assert from "node:assert/strict";
import { test } from "node:test";
import type { Booking } from "../../generated/types.gen.ts";
import { groupBookingsByDay, isInProgress } from "./agenda.ts";

// The Admin's browser is in New York (UTC-4 in June); Date reads the zone when it is used.
process.env.TZ = "America/New_York";

function booking(startsAt: string, minutes = 30): Booking {
  return {
    id: startsAt,
    eventType: { id: "call", title: "Call", durationMinutes: minutes },
    startsAt,
    endsAt: new Date(Date.parse(startsAt) + minutes * 60_000).toISOString(),
    email: "ada@example.com",
    name: "Ada",
    createdAt: "2026-05-25T12:00:00.000Z",
  };
}

// 22:30 on Tuesday, June 2 in New York.
const now = new Date("2026-06-03T02:30:00.000Z");

test("groups Bookings by local date under Today, Tomorrow, else the date, in server order", () => {
  const bookings = [
    // 23:00 on June 2 in New York.
    booking("2026-06-03T03:00:00.000Z"),
    // 00:00 on June 3 in New York.
    booking("2026-06-03T04:00:00.000Z"),
    booking("2026-06-03T14:00:00.000Z"),
    booking("2026-06-04T13:00:00.000Z"),
    booking("2026-06-09T13:00:00.000Z"),
  ];

  const groups = groupBookingsByDay(bookings, now);

  assert.deepEqual(
    groups.map(({ key, relative, bookings: day }) => [key, relative, day]),
    [
      ["2026-06-02", "Today", bookings.slice(0, 1)],
      ["2026-06-03", "Tomorrow", bookings.slice(1, 3)],
      ["2026-06-04", undefined, bookings.slice(3, 4)],
      ["2026-06-09", undefined, bookings.slice(4)],
    ],
  );
});

test("dates each group by its local midnight", () => {
  const [group] = groupBookingsByDay([booking("2026-06-04T13:00:00.000Z")], now);

  assert.equal(group?.date.getTime(), new Date("2026-06-04T04:00:00.000Z").getTime());
});

test("labels Tomorrow across a month end", () => {
  // 20:00 on Sunday, May 31 in New York; the Booking is at 09:00 on Monday, June 1.
  const groups = groupBookingsByDay(
    [booking("2026-06-01T13:00:00.000Z")],
    new Date("2026-06-01T00:00:00.000Z"),
  );

  assert.equal(groups[0]?.relative, "Tomorrow");
});

test("groups no Bookings into no days", () => {
  assert.deepEqual(groupBookingsByDay([], now), []);
});

test("a Booking is in progress from its start until it ends", () => {
  const call = booking("2026-06-03T02:00:00.000Z", 60);

  assert.equal(isInProgress(call, new Date("2026-06-03T01:59:59.999Z")), false);
  assert.equal(isInProgress(call, new Date("2026-06-03T02:00:00.000Z")), true);
  assert.equal(isInProgress(call, now), true);
});
