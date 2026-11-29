import assert from "node:assert/strict";
import { test } from "node:test";
import { DomainError } from "../domain/errors.ts";
import type { EventTypeInput } from "../generated/types.gen.ts";
import { makeEventTypeRepository } from "../repositories/event-types.ts";
import { makeEventTypesCreate } from "./event-types-create.ts";

function setup() {
  const eventTypes = makeEventTypeRepository();
  return { eventTypes, eventTypesCreate: makeEventTypesCreate({ eventTypes }) };
}

test("creates an Event type with trimmed text", async () => {
  const { eventTypes, eventTypesCreate } = setup();

  const created = await eventTypesCreate({
    title: "  Intro call ",
    description: "\tA short hello. \n",
    durationMinutes: 15,
  });

  assert.deepEqual(created, {
    id: created.id,
    title: "Intro call",
    description: "A short hello.",
    durationMinutes: 15,
  });
  assert.deepEqual(await eventTypes.list(), [created]);
});

test("omits a blank description", async () => {
  const { eventTypesCreate } = setup();

  const created = await eventTypesCreate({ title: "Call", description: "  ", durationMinutes: 30 });

  assert.equal("description" in created, false);
});

async function assertInvalidInput(input: EventTypeInput) {
  const { eventTypes, eventTypesCreate } = setup();

  await assert.rejects(
    eventTypesCreate(input),
    (error) => error instanceof DomainError && error.code === "invalid_input",
  );
  assert.deepEqual(await eventTypes.list(), []);
}

test("rejects a blank title", async () => {
  await assertInvalidInput({ title: " \t ", durationMinutes: 30 });
});

test("rejects an empty title", async () => {
  await assertInvalidInput({ title: "", durationMinutes: 30 });
});

test("checks the title length as sent, before trimming", async () => {
  await assertInvalidInput({ title: ` ${"a".repeat(100)}`, durationMinutes: 30 });
});

test("accepts a title of 100 characters", async () => {
  const { eventTypesCreate } = setup();

  const created = await eventTypesCreate({ title: "a".repeat(100), durationMinutes: 30 });

  assert.equal(created.title.length, 100);
});

test("checks the description length as sent, before trimming", async () => {
  await assertInvalidInput({
    title: "Call",
    description: `${"a".repeat(1000)} `,
    durationMinutes: 30,
  });
});

test("accepts a description of 1000 characters", async () => {
  const { eventTypesCreate } = setup();

  const created = await eventTypesCreate({
    title: "Call",
    description: "a".repeat(1000),
    durationMinutes: 30,
  });

  assert.equal(created.description?.length, 1000);
});

for (const durationMinutes of [15, 45, 240]) {
  test(`accepts a duration of ${durationMinutes} minutes`, async () => {
    const { eventTypesCreate } = setup();

    const created = await eventTypesCreate({ title: "Call", durationMinutes });

    assert.equal(created.durationMinutes, durationMinutes);
  });
}

for (const durationMinutes of [0, 10, 20, 15.5, 255, -15]) {
  test(`rejects a duration of ${durationMinutes} minutes`, async () => {
    await assertInvalidInput({ title: "Call", durationMinutes });
  });
}
