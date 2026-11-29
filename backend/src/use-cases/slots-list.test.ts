import assert from "node:assert/strict";
import { test } from "node:test";
import { DomainError } from "../domain/errors.ts";
import { makeBookingRepository } from "../repositories/bookings.ts";
import { makeEventTypeRepository } from "../repositories/event-types.ts";
import { makeBookingsCreate } from "./bookings-create.ts";
import { makeSlotsList } from "./slots-list.ts";

const wideRange = { from: "2026-01-01T00:00:00Z", to: "2027-01-01T00:00:00Z" };

async function setup({ now, timeZone = "UTC" }: { now: string; timeZone?: string }) {
  const eventTypes = makeEventTypeRepository();
  const deps = {
    eventTypes,
    bookings: makeBookingRepository(),
    clock: () => Temporal.Instant.from(now),
    timeZone,
  };
  return { eventTypes, slotsList: makeSlotsList(deps), bookingsCreate: makeBookingsCreate(deps) };
}

/** Creates one Event type and lists its Slots, by default over a range wider than the window. */
async function listSlots({
  now,
  timeZone,
  durationMinutes = 60,
  from = wideRange.from,
  to = wideRange.to,
}: {
  now: string;
  timeZone?: string;
  durationMinutes?: number;
  from?: string;
  to?: string;
}) {
  const { eventTypes, slotsList } = await setup({ now, ...(timeZone ? { timeZone } : {}) });
  const { id } = await eventTypes.create({ title: "Call", durationMinutes });
  return slotsList({ id, from, to });
}

function startsOn(slots: { startsAt: string }[], date: string) {
  return slots.filter(({ startsAt }) => startsAt.startsWith(date)).map(({ startsAt }) => startsAt);
}

// --- Booking window ---------------------------------------------------------

test("offers Slots from tomorrow through 14 days ahead, earliest first", async () => {
  // Monday.
  const slots = await listSlots({ now: "2026-06-01T07:00:00Z" });

  assert.deepEqual(slots.at(0), {
    startsAt: "2026-06-02T09:00:00Z",
    endsAt: "2026-06-02T10:00:00Z",
  });
  assert.deepEqual(slots.at(-1), {
    startsAt: "2026-06-15T17:00:00Z",
    endsAt: "2026-06-15T18:00:00Z",
  });
  const starts = slots.map(({ startsAt }) => startsAt);
  assert.deepEqual(starts, starts.toSorted());
});

test("offers nothing today, even before Working hours", async () => {
  const slots = await listSlots({ now: "2026-06-01T00:00:00Z" });

  assert.deepEqual(startsOn(slots, "2026-06-01"), []);
  assert.equal(slots.at(0)?.startsAt, "2026-06-02T09:00:00Z");
});

test("counts the window in calendar dates of ADMIN_TZ, not UTC", async () => {
  // Monday 22:30 in UTC is already Tuesday 07:30 in Tokyo (UTC+9).
  const slots = await listSlots({ now: "2026-06-01T22:30:00Z", timeZone: "Asia/Tokyo" });

  // Tomorrow in Tokyo is Wednesday; 09:00 there is 00:00 UTC.
  assert.equal(slots.at(0)?.startsAt, "2026-06-03T00:00:00Z");
  // Tuesday + 14 days is Tuesday 06-16 in Tokyo; the last hour starts 17:00 there.
  assert.equal(slots.at(-1)?.startsAt, "2026-06-16T08:00:00Z");
});

test("finds today correctly in a zone whose midnight DST skips", async () => {
  // Cairo springs forward at midnight on Friday 2026-04-24: 00:00 becomes 01:00 (UTC+3).
  const beforeMidnight = await listSlots({ now: "2026-04-23T21:30:00Z", timeZone: "Africa/Cairo" });
  const afterMidnight = await listSlots({ now: "2026-04-23T22:00:00Z", timeZone: "Africa/Cairo" });

  // Thursday 23:30 in Cairo: tomorrow is Friday, 09:00 at UTC+3.
  assert.equal(beforeMidnight.at(0)?.startsAt, "2026-04-24T06:00:00Z");
  // Friday 01:00 in Cairo: tomorrow is Saturday, so Monday comes first.
  assert.equal(afterMidnight.at(0)?.startsAt, "2026-04-27T06:00:00Z");
});

// --- Working hours and grid -------------------------------------------------

test("offers no Slots on weekends", async () => {
  // Friday.
  const slots = await listSlots({ now: "2026-06-05T12:00:00Z" });

  assert.deepEqual(startsOn(slots, "2026-06-06"), []);
  assert.deepEqual(startsOn(slots, "2026-06-07"), []);
  assert.equal(slots.at(0)?.startsAt, "2026-06-08T09:00:00Z");
  for (const { startsAt } of slots) {
    assert.ok(Temporal.Instant.from(startsAt).toZonedDateTimeISO("UTC").dayOfWeek <= 5, startsAt);
  }
});

test("starts Slots every 15 minutes, ending within Working hours", async () => {
  const slots = await listSlots({ now: "2026-06-01T07:00:00Z", durationMinutes: 90 });

  const tuesday = slots.filter(({ startsAt }) => startsAt.startsWith("2026-06-02"));
  assert.equal(tuesday.length, 31);
  assert.deepEqual(tuesday.slice(0, 3), [
    { startsAt: "2026-06-02T09:00:00Z", endsAt: "2026-06-02T10:30:00Z" },
    { startsAt: "2026-06-02T09:15:00Z", endsAt: "2026-06-02T10:45:00Z" },
    { startsAt: "2026-06-02T09:30:00Z", endsAt: "2026-06-02T11:00:00Z" },
  ]);
  assert.deepEqual(tuesday.at(-1), {
    startsAt: "2026-06-02T16:30:00Z",
    endsAt: "2026-06-02T18:00:00Z",
  });
});

test("fits a 4-hour Slot only when it ends by 18:00", async () => {
  const slots = await listSlots({ now: "2026-06-01T07:00:00Z", durationMinutes: 240 });

  const tuesday = startsOn(slots, "2026-06-02");
  assert.equal(tuesday.at(0), "2026-06-02T09:00:00Z");
  assert.equal(tuesday.at(-1), "2026-06-02T14:00:00Z");
});

test("follows DST: Working hours stay 09:00–18:00 on the Admin's wall clock", async () => {
  // Berlin moves from UTC+1 to UTC+2 on Sunday 2026-03-29.
  const slots = await listSlots({
    now: "2026-03-26T12:00:00Z",
    timeZone: "Europe/Berlin",
    durationMinutes: 15,
  });

  const friday = startsOn(slots, "2026-03-27");
  assert.equal(friday.at(0), "2026-03-27T08:00:00Z");
  assert.equal(friday.at(-1), "2026-03-27T16:45:00Z");
  const monday = startsOn(slots, "2026-03-30");
  assert.equal(monday.at(0), "2026-03-30T07:00:00Z");
  assert.equal(monday.at(-1), "2026-03-30T15:45:00Z");
  assert.equal(monday.length, 36);
});

// --- Range ------------------------------------------------------------------

test("offers the Slots that start in [from, to)", async () => {
  const slots = await listSlots({
    now: "2026-06-01T07:00:00Z",
    durationMinutes: 30,
    from: "2026-06-02T09:15:00Z",
    to: "2026-06-02T10:00:00Z",
  });

  assert.deepEqual(slots, [
    { startsAt: "2026-06-02T09:15:00Z", endsAt: "2026-06-02T09:45:00Z" },
    { startsAt: "2026-06-02T09:30:00Z", endsAt: "2026-06-02T10:00:00Z" },
    { startsAt: "2026-06-02T09:45:00Z", endsAt: "2026-06-02T10:15:00Z" },
  ]);
});

test("accepts a range with any offset", async () => {
  const slots = await listSlots({
    now: "2026-06-01T07:00:00Z",
    from: "2026-06-02T12:00:00+03:00",
    to: "2026-06-02T12:30:00+03:00",
  });

  assert.deepEqual(startsOn(slots, "2026-06-02"), ["2026-06-02T09:00:00Z", "2026-06-02T09:15:00Z"]);
});

test("offers nothing for a range outside the window", async () => {
  const slots = await listSlots({
    now: "2026-06-01T07:00:00Z",
    from: "2026-07-01T00:00:00Z",
    to: "2026-08-01T00:00:00Z",
  });

  assert.deepEqual(slots, []);
});

// --- Bookings ---------------------------------------------------------------

const guest = { email: "ada@example.com", name: "Ada" };
const tuesdayMorning = { from: "2026-06-02T09:00:00Z", to: "2026-06-02T12:00:00Z" };

test("hides the Slots that overlap a Booking of any Event type, keeping back-to-back ones", async () => {
  const { eventTypes, slotsList, bookingsCreate } = await setup({ now: "2026-06-01T07:00:00Z" });
  const call = await eventTypes.create({ title: "Call", durationMinutes: 30 });
  const long = await eventTypes.create({ title: "Long call", durationMinutes: 60 });
  await bookingsCreate({ eventTypeId: long.id, startsAt: "2026-06-02T10:00:00Z", ...guest });

  const slots = await slotsList({ id: call.id, ...tuesdayMorning });

  assert.deepEqual(
    slots.map(({ startsAt }) => startsAt.slice(11, 16)),
    // 09:45 would end 10:15 and 10:00–10:45 start inside the Booking; 09:30 and 11:00 touch it.
    ["09:00", "09:15", "09:30", "11:00", "11:15", "11:30", "11:45"],
  );
});

test("hides a longer Slot that would cover a shorter Booking", async () => {
  const { eventTypes, slotsList, bookingsCreate } = await setup({ now: "2026-06-01T07:00:00Z" });
  const call = await eventTypes.create({ title: "Call", durationMinutes: 30 });
  const long = await eventTypes.create({ title: "Long call", durationMinutes: 60 });
  await bookingsCreate({ eventTypeId: call.id, startsAt: "2026-06-02T10:30:00Z", ...guest });

  const slots = await slotsList({ id: long.id, ...tuesdayMorning });

  assert.deepEqual(
    slots.map(({ startsAt }) => startsAt.slice(11, 16)),
    ["09:00", "09:15", "09:30", "11:00", "11:15", "11:30", "11:45"],
  );
});

test("keeps blocking Slots after the booked Event type is deleted", async () => {
  const { eventTypes, slotsList, bookingsCreate } = await setup({ now: "2026-06-01T07:00:00Z" });
  const call = await eventTypes.create({ title: "Call", durationMinutes: 60 });
  const gone = await eventTypes.create({ title: "Gone", durationMinutes: 60 });
  await bookingsCreate({ eventTypeId: gone.id, startsAt: "2026-06-02T10:00:00Z", ...guest });
  await eventTypes.delete(gone.id);

  const slots = await slotsList({ id: call.id, ...tuesdayMorning });

  assert.deepEqual(
    slots.map(({ startsAt }) => startsAt.slice(11, 16)),
    ["09:00", "11:00", "11:15", "11:30", "11:45"],
  );
});

// --- Errors -----------------------------------------------------------------

function isDomainError(code: string) {
  return (error: unknown) => error instanceof DomainError && error.code === code;
}

test("rejects a range where from is not before to", async () => {
  const { eventTypes, slotsList } = await setup({ now: "2026-06-01T07:00:00Z" });
  const { id } = await eventTypes.create({ title: "Call", durationMinutes: 30 });

  await assert.rejects(
    slotsList({ id, from: "2026-06-02T09:00:00Z", to: "2026-06-02T09:00:00Z" }),
    isDomainError("invalid_input"),
  );
  await assert.rejects(
    slotsList({ id, from: "2026-06-03T00:00:00Z", to: "2026-06-02T00:00:00Z" }),
    isDomainError("invalid_input"),
  );
});

for (const malformed of ["yesterday", "2026-06-02", "2026-06-02T09:00:00"]) {
  test(`rejects a malformed date-time: ${malformed}`, async () => {
    const { eventTypes, slotsList } = await setup({ now: "2026-06-01T07:00:00Z" });
    const { id } = await eventTypes.create({ title: "Call", durationMinutes: 30 });

    await assert.rejects(
      slotsList({ id, from: malformed, to: wideRange.to }),
      isDomainError("invalid_input"),
    );
    await assert.rejects(
      slotsList({ id, from: wideRange.from, to: malformed }),
      isDomainError("invalid_input"),
    );
  });
}

test("rejects an unknown Event type", async () => {
  const { slotsList } = await setup({ now: "2026-06-01T07:00:00Z" });

  await assert.rejects(
    slotsList({ id: "no-such-id", ...wideRange }),
    isDomainError("event_type_not_found"),
  );
});

test("checks the range before the Event type", async () => {
  const { slotsList } = await setup({ now: "2026-06-01T07:00:00Z" });

  await assert.rejects(
    slotsList({ id: "no-such-id", from: wideRange.to, to: wideRange.from }),
    isDomainError("invalid_input"),
  );
});
