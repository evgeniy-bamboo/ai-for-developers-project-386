import assert from "node:assert/strict";
import { test } from "node:test";
import type { EventType, Slot } from "../../generated/types.gen.ts";
import { resolvePicks } from "./picks.ts";

const intro: EventType = { id: "intro", title: "Intro call", durationMinutes: 15 };
const consultation: EventType = { id: "consultation", title: "Consultation", durationMinutes: 30 };
const eventTypes = [intro, consultation];

const nine: Slot = { startsAt: "2026-06-02T09:00:00Z", endsAt: "2026-06-02T09:30:00Z" };
const ten: Slot = { startsAt: "2026-06-02T10:00:00Z", endsAt: "2026-06-02T10:30:00Z" };
const nextDay: Slot = { startsAt: "2026-06-03T09:00:00Z", endsAt: "2026-06-03T09:30:00Z" };
const slotsByDate = new Map([
  ["2026-06-02", [nine, ten]],
  ["2026-06-03", [nextDay]],
]);

const picks = { typeId: "consultation", date: "2026-06-02", slot: nine.startsAt };

test("keeps the picks while the Event types load", () => {
  assert.deepEqual(resolvePicks({ picks, eventTypes: undefined, slotsByDate: undefined }), {
    picks,
    type: undefined,
    slot: undefined,
    typeGone: false,
  });
});

test("resolves a known Event type and keeps the later picks while the Slots load", () => {
  assert.deepEqual(resolvePicks({ picks, eventTypes, slotsByDate: undefined }), {
    picks,
    type: consultation,
    slot: undefined,
    typeGone: false,
  });
});

test("resolves the date and the Slot once the Slots load", () => {
  assert.deepEqual(resolvePicks({ picks, eventTypes, slotsByDate }), {
    picks,
    type: consultation,
    slot: nine,
    typeGone: false,
  });
});

test("drops a date without Slots with the Slot after it", () => {
  const stale = { ...picks, date: "2026-06-04", slot: "2026-06-04T09:00:00Z" };

  assert.deepEqual(resolvePicks({ picks: stale, eventTypes, slotsByDate }), {
    picks: { typeId: "consultation" },
    type: consultation,
    slot: undefined,
    typeGone: false,
  });
});

test("drops a Slot no longer offered and keeps its date", () => {
  const stale = { ...picks, slot: "2026-06-02T09:15:00Z" };

  assert.deepEqual(resolvePicks({ picks: stale, eventTypes, slotsByDate }), {
    picks: { typeId: "consultation", date: "2026-06-02" },
    type: consultation,
    slot: undefined,
    typeGone: false,
  });
});

test("drops a Slot of another date", () => {
  const stale = { ...picks, slot: nextDay.startsAt };

  assert.deepEqual(resolvePicks({ picks: stale, eventTypes, slotsByDate }).picks, {
    typeId: "consultation",
    date: "2026-06-02",
  });
});

test("drops a Slot picked without a date", () => {
  const { date: _date, ...rest } = picks;

  assert.deepEqual(resolvePicks({ picks: rest, eventTypes, slotsByDate }).picks, {
    typeId: "consultation",
  });
});

test("drops an unknown Event type with the picks after it", () => {
  const stale = { ...picks, typeId: "deleted" };

  assert.deepEqual(resolvePicks({ picks: stale, eventTypes, slotsByDate: undefined }), {
    picks: {},
    type: undefined,
    slot: undefined,
    typeGone: true,
  });
});

test("drops an unknown Event type when there are no Event types", () => {
  assert.deepEqual(resolvePicks({ picks, eventTypes: [], slotsByDate: undefined }), {
    picks: {},
    type: undefined,
    slot: undefined,
    typeGone: true,
  });
});

test("drops a date and a time picked without an Event type", () => {
  const { typeId: _typeId, ...rest } = picks;

  assert.deepEqual(resolvePicks({ picks: rest, eventTypes, slotsByDate: undefined }), {
    picks: {},
    type: undefined,
    slot: undefined,
    typeGone: false,
  });
});
