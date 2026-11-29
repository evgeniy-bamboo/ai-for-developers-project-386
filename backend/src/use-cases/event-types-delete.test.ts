import assert from "node:assert/strict";
import { test } from "node:test";
import { DomainError } from "../domain/errors.ts";
import { makeEventTypeRepository } from "../repositories/event-types.ts";
import { makeEventTypesDelete } from "./event-types-delete.ts";

async function setup() {
  const eventTypes = makeEventTypeRepository();
  const kept = await eventTypes.create({ title: "Intro call", durationMinutes: 15 });
  const doomed = await eventTypes.create({ title: "Consultation", durationMinutes: 30 });
  return { eventTypes, kept, doomed, eventTypesDelete: makeEventTypesDelete({ eventTypes }) };
}

test("deletes the Event type", async () => {
  const { eventTypes, kept, doomed, eventTypesDelete } = await setup();

  await eventTypesDelete({ id: doomed.id });

  assert.deepEqual(await eventTypes.list(), [kept]);
});

test("rejects an unknown Event type", async () => {
  const { eventTypesDelete } = await setup();

  await assert.rejects(
    eventTypesDelete({ id: "no-such-id" }),
    (error) => error instanceof DomainError && error.code === "event_type_not_found",
  );
});

test("rejects an Event type that is already deleted", async () => {
  const { doomed, eventTypesDelete } = await setup();
  await eventTypesDelete({ id: doomed.id });

  await assert.rejects(
    eventTypesDelete({ id: doomed.id }),
    (error) => error instanceof DomainError && error.code === "event_type_not_found",
  );
});
