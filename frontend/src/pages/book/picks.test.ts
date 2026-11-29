import assert from "node:assert/strict";
import { test } from "node:test";
import type { EventType } from "../../generated/types.gen.ts";
import { resolvePicks } from "./picks.ts";

const intro: EventType = { id: "intro", title: "Intro call", durationMinutes: 15 };
const consultation: EventType = { id: "consultation", title: "Consultation", durationMinutes: 30 };
const eventTypes = [intro, consultation];

const picks = { typeId: "consultation", date: "2026-06-02", slot: "2026-06-02T09:00:00.000Z" };

test("keeps the picks while the Event types load", () => {
  assert.deepEqual(resolvePicks({ picks, eventTypes: undefined }), {
    picks,
    type: undefined,
    typeGone: false,
  });
});

test("resolves a known Event type and keeps the later picks", () => {
  assert.deepEqual(resolvePicks({ picks, eventTypes }), {
    picks,
    type: consultation,
    typeGone: false,
  });
});

test("drops an unknown Event type with the picks after it", () => {
  assert.deepEqual(resolvePicks({ picks: { ...picks, typeId: "deleted" }, eventTypes }), {
    picks: {},
    type: undefined,
    typeGone: true,
  });
});

test("drops an unknown Event type when there are no Event types", () => {
  assert.deepEqual(resolvePicks({ picks, eventTypes: [] }), {
    picks: {},
    type: undefined,
    typeGone: true,
  });
});

test("drops a date and a time picked without an Event type", () => {
  const { typeId: _typeId, ...rest } = picks;

  assert.deepEqual(resolvePicks({ picks: rest, eventTypes }), {
    picks: {},
    type: undefined,
    typeGone: false,
  });
});
