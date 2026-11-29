import assert from "node:assert/strict";
import { test } from "node:test";
import { makeEventTypeRepository } from "../repositories/event-types.ts";
import { makeEventTypesList } from "./event-types-list.ts";

test("lists Event types by duration, then title", async () => {
  const eventTypes = makeEventTypeRepository();
  await eventTypes.create({ title: "Deep dive", durationMinutes: 60 });
  await eventTypes.create({ title: "Consultation", durationMinutes: 30 });
  await eventTypes.create({ title: "Review", durationMinutes: 15 });
  await eventTypes.create({ title: "Intro call", durationMinutes: 15 });
  const eventTypesList = makeEventTypesList({ eventTypes });

  const list = await eventTypesList();

  assert.deepEqual(
    list.map(({ title, durationMinutes }) => [title, durationMinutes]),
    [
      ["Intro call", 15],
      ["Review", 15],
      ["Consultation", 30],
      ["Deep dive", 60],
    ],
  );
});

test("orders Event types with the same duration and title by id", async () => {
  const eventTypes = makeEventTypeRepository();
  for (let i = 0; i < 5; i += 1) await eventTypes.create({ title: "Call", durationMinutes: 30 });
  const eventTypesList = makeEventTypesList({ eventTypes });

  const ids = (await eventTypesList()).map(({ id }) => id);

  assert.equal(new Set(ids).size, 5);
  for (let i = 1; i < ids.length; i += 1) assert.ok(ids[i - 1] < ids[i], `${ids.join()} by id`);
});

test("lists nothing when there are no Event types", async () => {
  const eventTypesList = makeEventTypesList({ eventTypes: makeEventTypeRepository() });

  assert.deepEqual(await eventTypesList(), []);
});
