import assert from "node:assert/strict";
import { test } from "node:test";
import { DomainError } from "../domain/errors.ts";
import type { BookingInput } from "../generated/types.gen.ts";
import { makeBookingRepository } from "../repositories/bookings.ts";
import { makeEventTypeRepository } from "../repositories/event-types.ts";
import { makeBookingsCreate } from "./bookings-create.ts";

/** A Monday morning, before Working hours in UTC: the window is Tuesday 06-02 to Monday 06-15. */
const monday = "2026-06-01T07:00:00Z";

async function setup({ now = monday, timeZone = "UTC" }: { now?: string; timeZone?: string } = {}) {
  const eventTypes = makeEventTypeRepository();
  const bookingsCreate = makeBookingsCreate({
    eventTypes,
    bookings: makeBookingRepository(),
    clock: () => Temporal.Instant.from(now),
    timeZone,
  });
  const call = await eventTypes.create({ title: "Call", durationMinutes: 30 });
  const long = await eventTypes.create({ title: "Long call", durationMinutes: 60 });
  return { eventTypes, bookingsCreate, call, long };
}

const guest = { email: "ada@example.com", name: "Ada" };

function isDomainError(code: string) {
  return (error: unknown) => error instanceof DomainError && error.code === code;
}

// --- Booking ----------------------------------------------------------------

test("books a Slot with a snapshot of the Event type", async () => {
  const { bookingsCreate, call } = await setup();

  const booking = await bookingsCreate({
    eventTypeId: call.id,
    startsAt: "2026-06-02T10:00:00Z",
    email: " Ada@Example.com\t",
    name: "  Ada Lovelace ",
    notes: " Let's talk about engines. \n",
  });

  assert.deepEqual(booking, {
    id: booking.id,
    eventType: { id: call.id, title: "Call", durationMinutes: 30 },
    startsAt: "2026-06-02T10:00:00Z",
    endsAt: "2026-06-02T10:30:00Z",
    email: "Ada@Example.com",
    name: "Ada Lovelace",
    notes: "Let's talk about engines.",
    createdAt: monday,
  });
});

test("omits blank notes", async () => {
  const booking = await assertBooked({ notes: " \n " });

  assert.equal("notes" in booking, false);
});

test("accepts a start with any offset and answers in UTC", async () => {
  const booking = await assertBooked({ startsAt: "2026-06-02T13:00:00+03:00" });

  assert.equal(booking.startsAt, "2026-06-02T10:00:00Z");
  assert.equal(booking.endsAt, "2026-06-02T10:30:00Z");
});

test("keeps the snapshot when the Event type changes later", async () => {
  const { eventTypes, bookingsCreate, call } = await setup();
  const booking = await bookingsCreate({
    eventTypeId: call.id,
    startsAt: "2026-06-02T10:00:00Z",
    ...guest,
  });

  await eventTypes.update({ id: call.id, title: "Renamed", durationMinutes: 60 });

  assert.deepEqual(booking.eventType, { id: call.id, title: "Call", durationMinutes: 30 });
});

// --- Input limits -----------------------------------------------------------

/** Books 10:00 tomorrow of the 30-minute Event type, with `input` overriding the defaults. */
async function assertBooked(input: Partial<BookingInput>) {
  const { bookingsCreate, call } = await setup();

  return bookingsCreate({
    eventTypeId: call.id,
    startsAt: "2026-06-02T10:00:00Z",
    ...guest,
    ...input,
  });
}

async function assertRejected(code: string, input: Partial<BookingInput>) {
  await assert.rejects(assertBooked(input), isDomainError(code));
}

for (const email of ["", "ada", "ada@", "@example.com", "ada@@example.com", "a da@example.com"]) {
  test(`rejects an invalid email: ${JSON.stringify(email)}`, async () => {
    await assertRejected("invalid_input", { email });
  });
}

test("accepts an email of 254 characters", async () => {
  const booking = await assertBooked({ email: `${"a".repeat(242)}@example.com` });

  assert.equal(booking.email.length, 254);
});

test("checks the email length as sent, before trimming", async () => {
  await assertRejected("invalid_input", { email: ` ${"a".repeat(242)}@example.com` });
});

test("rejects an empty name", async () => {
  await assertRejected("invalid_input", { name: "" });
});

test("rejects a blank name", async () => {
  await assertRejected("invalid_input", { name: " \t " });
});

test("accepts a name of 100 characters", async () => {
  const booking = await assertBooked({ name: "a".repeat(100) });

  assert.equal(booking.name.length, 100);
});

test("checks the name length as sent, before trimming", async () => {
  await assertRejected("invalid_input", { name: `${"a".repeat(100)} ` });
});

test("accepts notes of 1000 characters", async () => {
  const booking = await assertBooked({ notes: "a".repeat(1000) });

  assert.equal(booking.notes?.length, 1000);
});

test("checks the notes length as sent, before trimming", async () => {
  await assertRejected("invalid_input", { notes: ` ${"a".repeat(1000)}` });
});

for (const startsAt of ["tomorrow", "2026-06-02", "2026-06-02T10:00:00"]) {
  test(`rejects a malformed start: ${startsAt}`, async () => {
    await assertRejected("invalid_input", { startsAt });
  });
}

// --- Event type -------------------------------------------------------------

test("rejects an unknown Event type", async () => {
  await assertRejected("event_type_not_found", { eventTypeId: "no-such-id" });
});

test("rejects a deleted Event type", async () => {
  const { eventTypes, bookingsCreate, call } = await setup();
  await eventTypes.delete(call.id);

  await assert.rejects(
    bookingsCreate({ eventTypeId: call.id, startsAt: "2026-06-02T10:00:00Z", ...guest }),
    isDomainError("event_type_not_found"),
  );
});

test("checks the input before the Event type", async () => {
  await assertRejected("invalid_input", { eventTypeId: "no-such-id", name: " " });
});

test("checks the Event type before the Slot", async () => {
  await assertRejected("event_type_not_found", {
    eventTypeId: "no-such-id",
    startsAt: "2026-06-06T10:00:00Z",
  });
});

// --- Booking window, Working hours and grid ---------------------------------

for (const [startsAt, why] of [
  ["2026-06-02T09:00:00Z", "the first Slot of tomorrow"],
  ["2026-06-15T17:30:00Z", "the last Slot of the 14th day"],
  ["2026-06-03T12:45:00Z", "a quarter-hour Slot"],
] as const) {
  test(`books ${why}`, async () => {
    const booking = await assertBooked({ startsAt });

    assert.equal(booking.startsAt, startsAt);
  });
}

for (const [startsAt, why] of [
  ["2026-06-01T10:00:00Z", "today"],
  ["2026-06-16T10:00:00Z", "on the 15th day"],
  ["2026-05-29T10:00:00Z", "in the past"],
  ["2026-06-06T10:00:00Z", "on Saturday"],
  ["2026-06-07T10:00:00Z", "on Sunday"],
  ["2026-06-02T08:45:00Z", "before 09:00"],
  ["2026-06-02T17:45:00Z", "ending after 18:00"],
  ["2026-06-02T18:00:00Z", "at 18:00"],
  ["2026-06-02T10:05:00Z", "off the 15-minute grid"],
  ["2026-06-02T10:00:30Z", "off the grid by seconds"],
] as const) {
  test(`rejects a Slot ${why}`, async () => {
    await assertRejected("invalid_slot", { startsAt });
  });
}

test("counts the window and Working hours in ADMIN_TZ", async () => {
  // Monday 22:30 UTC is Tuesday 07:30 in Tokyo, so tomorrow there is Wednesday.
  const { bookingsCreate, call } = await setup({
    now: "2026-06-01T22:30:00Z",
    timeZone: "Asia/Tokyo",
  });
  const book = (startsAt: string) => bookingsCreate({ eventTypeId: call.id, startsAt, ...guest });

  // Tuesday 18:00 in Tokyo: today there, and after Working hours.
  await assert.rejects(book("2026-06-02T09:00:00Z"), isDomainError("invalid_slot"));
  // Wednesday 09:00 in Tokyo.
  const booking = await book("2026-06-03T00:00:00Z");
  assert.equal(booking.startsAt, "2026-06-03T00:00:00Z");
});

test("checks the Slot before overlap", async () => {
  const { bookingsCreate, call, long } = await setup();
  await bookingsCreate({ eventTypeId: long.id, startsAt: "2026-06-02T10:00:00Z", ...guest });

  await assert.rejects(
    bookingsCreate({ eventTypeId: call.id, startsAt: "2026-06-02T10:10:00Z", ...guest }),
    isDomainError("invalid_slot"),
  );
});

// --- Overlap ----------------------------------------------------------------

test("rejects a Slot that starts inside a longer Booking", async () => {
  const { bookingsCreate, call, long } = await setup();
  await bookingsCreate({ eventTypeId: long.id, startsAt: "2026-06-02T10:00:00Z", ...guest });

  await assert.rejects(
    bookingsCreate({ eventTypeId: call.id, startsAt: "2026-06-02T10:30:00Z", ...guest }),
    isDomainError("slot_taken"),
  );
});

test("rejects a longer Slot that covers a Booking", async () => {
  const { bookingsCreate, call, long } = await setup();
  await bookingsCreate({ eventTypeId: call.id, startsAt: "2026-06-02T10:30:00Z", ...guest });

  await assert.rejects(
    bookingsCreate({ eventTypeId: long.id, startsAt: "2026-06-02T10:00:00Z", ...guest }),
    isDomainError("slot_taken"),
  );
});

test("rejects the same Slot twice", async () => {
  const { bookingsCreate, call } = await setup();
  const input = { eventTypeId: call.id, startsAt: "2026-06-02T10:00:00Z", ...guest };
  await bookingsCreate(input);

  await assert.rejects(bookingsCreate(input), isDomainError("slot_taken"));
});

test("books back-to-back Slots on both sides of a Booking", async () => {
  const { bookingsCreate, call, long } = await setup();
  await bookingsCreate({ eventTypeId: long.id, startsAt: "2026-06-02T10:00:00Z", ...guest });

  const after = await bookingsCreate({
    eventTypeId: call.id,
    startsAt: "2026-06-02T11:00:00Z",
    ...guest,
  });
  const before = await bookingsCreate({
    eventTypeId: call.id,
    startsAt: "2026-06-02T09:30:00Z",
    ...guest,
  });

  assert.equal(after.startsAt, "2026-06-02T11:00:00Z");
  assert.equal(before.startsAt, "2026-06-02T09:30:00Z");
});

test("books only one of two simultaneous requests for one Slot", async () => {
  const { bookingsCreate, call } = await setup();
  const input = { eventTypeId: call.id, startsAt: "2026-06-02T10:00:00Z", ...guest };

  const results = await Promise.allSettled([bookingsCreate(input), bookingsCreate(input)]);

  assert.deepEqual(results.map(({ status }) => status).toSorted(), ["fulfilled", "rejected"]);
  const rejected = results.find((result) => result.status === "rejected");
  assert.ok(isDomainError("slot_taken")(rejected?.reason));
});
