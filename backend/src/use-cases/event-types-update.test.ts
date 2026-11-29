import assert from "node:assert/strict";
import { test } from "node:test";
import { DomainError } from "../domain/errors.ts";
import type { EventTypeInput } from "../generated/types.gen.ts";
import { makeEventTypeRepository } from "../repositories/event-types.ts";
import { makeEventTypesUpdate } from "./event-types-update.ts";

async function setup() {
  const eventTypes = makeEventTypeRepository();
  const existing = await eventTypes.create({
    title: "Intro call",
    description: "A short hello.",
    durationMinutes: 15,
  });
  return { eventTypes, existing, eventTypesUpdate: makeEventTypesUpdate({ eventTypes }) };
}

test("replaces every field, with the text trimmed", async () => {
  const { eventTypes, existing, eventTypesUpdate } = await setup();

  const updated = await eventTypesUpdate({
    id: existing.id,
    input: { title: " Consultation ", description: " One question. ", durationMinutes: 45 },
  });

  const expected = {
    id: existing.id,
    title: "Consultation",
    description: "One question.",
    durationMinutes: 45,
  };
  assert.deepEqual(updated, expected);
  assert.deepEqual(await eventTypes.list(), [expected]);
});

test("clears the description when it is omitted", async () => {
  const { eventTypes, existing, eventTypesUpdate } = await setup();

  const updated = await eventTypesUpdate({
    id: existing.id,
    input: { title: "Intro call", durationMinutes: 15 },
  });

  assert.equal("description" in updated, false);
  assert.deepEqual(await eventTypes.list(), [updated]);
});

test("clears a blank description", async () => {
  const { existing, eventTypesUpdate } = await setup();

  const updated = await eventTypesUpdate({
    id: existing.id,
    input: { title: "Intro call", description: " \n ", durationMinutes: 15 },
  });

  assert.equal("description" in updated, false);
});

test("rejects an unknown Event type", async () => {
  const { eventTypes, existing, eventTypesUpdate } = await setup();

  await assert.rejects(
    eventTypesUpdate({ id: "no-such-id", input: { title: "Call", durationMinutes: 30 } }),
    (error) => error instanceof DomainError && error.code === "event_type_not_found",
  );
  assert.deepEqual(await eventTypes.list(), [existing]);
});

test("checks the input before looking up the Event type", async () => {
  const { eventTypesUpdate } = await setup();

  await assert.rejects(
    eventTypesUpdate({ id: "no-such-id", input: { title: " ", durationMinutes: 30 } }),
    (error) => error instanceof DomainError && error.code === "invalid_input",
  );
});

for (const [name, input] of [
  ["a blank title", { title: " \t ", durationMinutes: 30 }],
  ["a title over 100 characters", { title: "a".repeat(101), durationMinutes: 30 }],
  [
    "a description over 1000 characters",
    { title: "Call", description: "a".repeat(1001), durationMinutes: 30 },
  ],
  ["a duration off the 15-minute steps", { title: "Call", durationMinutes: 50 }],
  ["a duration over 4 hours", { title: "Call", durationMinutes: 255 }],
] satisfies [string, EventTypeInput][]) {
  test(`rejects ${name} and keeps the Event type`, async () => {
    const { eventTypes, existing, eventTypesUpdate } = await setup();

    await assert.rejects(
      eventTypesUpdate({ id: existing.id, input }),
      (error) => error instanceof DomainError && error.code === "invalid_input",
    );
    assert.deepEqual(await eventTypes.list(), [existing]);
  });
}
