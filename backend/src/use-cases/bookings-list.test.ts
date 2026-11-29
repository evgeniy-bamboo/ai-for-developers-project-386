import assert from "node:assert/strict";
import { test } from "node:test";
import { makeBookingRepository } from "../repositories/bookings.ts";
import { makeEventTypeRepository } from "../repositories/event-types.ts";
import { makeBookingsCreate } from "./bookings-create.ts";
import { makeBookingsList } from "./bookings-list.ts";
import { makeEventTypesDelete } from "./event-types-delete.ts";
import { makeEventTypesUpdate } from "./event-types-update.ts";

const call = { id: "call", title: "Call", durationMinutes: 30 };
const guest = { email: "ada@example.com", name: "Ada" };

/** Stores a 30-minute Booking of `call` from `startsAt`, created a week earlier. */
function booking(startsAt: string) {
  const start = Temporal.Instant.from(startsAt);
  return {
    eventType: call,
    startsAt: start,
    endsAt: start.add({ minutes: 30 }),
    ...guest,
    createdAt: Temporal.Instant.from("2026-05-25T12:00:00Z"),
  };
}

test("lists no Bookings when none exist", async () => {
  const bookingsList = makeBookingsList({
    bookings: makeBookingRepository(),
    clock: () => Temporal.Instant.from("2026-06-02T10:00:00Z"),
  });

  assert.deepEqual(await bookingsList(), []);
});

test("lists the Upcoming bookings earliest first, in progress included, ended excluded", async () => {
  const bookings = makeBookingRepository();
  for (const startsAt of [
    "2026-06-03T09:00:00Z",
    // In progress at 10:15.
    "2026-06-02T10:00:00Z",
    // Ended at 09:30.
    "2026-06-02T09:00:00Z",
    "2026-06-02T10:30:00Z",
  ]) {
    assert.notEqual(await bookings.add(booking(startsAt)), "overlap");
  }
  const bookingsList = makeBookingsList({
    bookings,
    clock: () => Temporal.Instant.from("2026-06-02T10:15:00Z"),
  });

  const list = await bookingsList();

  assert.deepEqual(
    list.map(({ startsAt }) => startsAt),
    ["2026-06-02T10:00:00Z", "2026-06-02T10:30:00Z", "2026-06-03T09:00:00Z"],
  );
});

test("drops a Booking the moment it ends", async () => {
  const bookings = makeBookingRepository();
  await bookings.add(booking("2026-06-02T09:45:00Z"));
  const bookingsList = makeBookingsList({
    bookings,
    clock: () => Temporal.Instant.from("2026-06-02T10:15:00Z"),
  });

  assert.deepEqual(await bookingsList(), []);
});

test("answers each Booking with its snapshot and times in UTC", async () => {
  const bookings = makeBookingRepository();
  await bookings.add({ ...booking("2026-06-02T10:30:00Z"), notes: "About engines" });
  const bookingsList = makeBookingsList({
    bookings,
    clock: () => Temporal.Instant.from("2026-06-01T07:00:00Z"),
  });

  const [listed] = await bookingsList();

  assert.ok(listed !== undefined);
  assert.deepEqual(listed, {
    id: listed.id,
    eventType: { id: "call", title: "Call", durationMinutes: 30 },
    startsAt: "2026-06-02T10:30:00Z",
    endsAt: "2026-06-02T11:00:00Z",
    email: "ada@example.com",
    name: "Ada",
    notes: "About engines",
    createdAt: "2026-05-25T12:00:00Z",
  });
});

// --- Event type changes -----------------------------------------------------

/** A Monday morning, before Working hours in UTC. */
const clock = () => Temporal.Instant.from("2026-06-01T07:00:00Z");

/** One Booking of a 30-minute Event type, made through the use case at a fixed time. */
async function setupBooked() {
  const eventTypes = makeEventTypeRepository();
  const bookings = makeBookingRepository();
  const type = await eventTypes.create({ title: "Call", durationMinutes: 30 });
  const booked = await makeBookingsCreate({ eventTypes, bookings, clock, timeZone: "UTC" })({
    eventTypeId: type.id,
    startsAt: "2026-06-02T10:00:00Z",
    ...guest,
  });
  return { eventTypes, type, booked, bookingsList: makeBookingsList({ bookings, clock }) };
}

test("keeps a Booking's snapshot when its Event type is edited", async () => {
  const { eventTypes, type, booked, bookingsList } = await setupBooked();

  await makeEventTypesUpdate({ eventTypes })({
    id: type.id,
    input: { title: "Renamed", durationMinutes: 60 },
  });

  assert.deepEqual(await bookingsList(), [booked]);
});

test("keeps a Booking when its Event type is deleted", async () => {
  const { eventTypes, type, booked, bookingsList } = await setupBooked();

  await makeEventTypesDelete({ eventTypes })({ id: type.id });

  assert.deepEqual(await bookingsList(), [booked]);
});
