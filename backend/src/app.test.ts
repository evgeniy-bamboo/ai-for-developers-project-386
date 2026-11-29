import assert from "node:assert/strict";
import { test } from "node:test";
import { buildApp } from "./app.ts";
import { DomainError } from "./domain/errors.ts";

test("GET /api/health reports ok", async (t) => {
  const app = await buildApp({ seedEventTypes: [] });
  t.after(() => app.close());

  const response = await app.inject({ method: "GET", url: "/api/health" });

  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.json(), { status: "ok" });
});

test("the app starts with the seeded Event types", async (t) => {
  const app = await buildApp();
  t.after(() => app.close());

  const response = await app.inject({ method: "GET", url: "/api/event-types" });

  assert.equal(response.statusCode, 200);
  assert.deepEqual(
    response.json().map(({ title, durationMinutes }: Record<string, unknown>) => ({
      title,
      durationMinutes,
    })),
    [
      { title: "Intro call", durationMinutes: 15 },
      { title: "Consultation", durationMinutes: 30 },
      { title: "Deep dive", durationMinutes: 60 },
    ],
  );
});

test("the app lists Slots by its clock and time zone", async (t) => {
  // Monday 22:30 UTC is Tuesday 07:30 in Tokyo, so tomorrow there is Wednesday.
  const app = await buildApp({
    clock: () => Temporal.Instant.from("2026-06-01T22:30:00Z"),
    timeZone: "Asia/Tokyo",
    seedEventTypes: [{ title: "Call", durationMinutes: 30 }],
  });
  t.after(() => app.close());
  const [eventType] = (await app.inject({ method: "GET", url: "/api/event-types" })).json();

  const response = await app.inject({
    method: "GET",
    url: `/api/event-types/${eventType.id}/slots`,
    query: { from: "2026-06-01T00:00:00Z", to: "2026-06-04T00:00:00Z" },
  });

  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.json().at(0), {
    startsAt: "2026-06-03T00:00:00Z",
    endsAt: "2026-06-03T00:30:00Z",
  });
});

test("the app books by its clock and time zone", async (t) => {
  // Monday 22:30 UTC is Tuesday 07:30 in Tokyo, so tomorrow there is Wednesday.
  const app = await buildApp({
    clock: () => Temporal.Instant.from("2026-06-01T22:30:00Z"),
    timeZone: "Asia/Tokyo",
    seedEventTypes: [{ title: "Call", durationMinutes: 30 }],
  });
  t.after(() => app.close());
  const [eventType] = (await app.inject({ method: "GET", url: "/api/event-types" })).json();
  const book = (startsAt: string) =>
    app.inject({
      method: "POST",
      url: "/api/bookings",
      body: { eventTypeId: eventType.id, startsAt, email: "ada@example.com", name: "Ada" },
    });

  const today = await book("2026-06-02T00:00:00Z");
  const tomorrow = await book("2026-06-03T00:00:00Z");

  assert.equal(today.statusCode, 422);
  assert.equal(tomorrow.statusCode, 201);
  assert.equal(tomorrow.json().createdAt, "2026-06-01T22:30:00Z");
});

test("the app lists Upcoming bookings by its clock", async (t) => {
  let now = Temporal.Instant.from("2026-06-01T07:00:00Z");
  const app = await buildApp({
    clock: () => now,
    seedEventTypes: [{ title: "Call", durationMinutes: 30 }],
  });
  t.after(() => app.close());
  const [eventType] = (await app.inject({ method: "GET", url: "/api/event-types" })).json();
  const booked = await app.inject({
    method: "POST",
    url: "/api/bookings",
    body: {
      eventTypeId: eventType.id,
      startsAt: "2026-06-02T10:00:00Z",
      email: "ada@example.com",
      name: "Ada",
    },
  });
  assert.equal(booked.statusCode, 201);
  const list = async () => (await app.inject({ method: "GET", url: "/api/bookings" })).json();

  now = Temporal.Instant.from("2026-06-02T10:29:00Z");
  const inProgress = await list();
  now = Temporal.Instant.from("2026-06-02T10:30:00Z");
  const ended = await list();

  assert.deepEqual(inProgress, [booked.json()]);
  assert.deepEqual(ended, []);
});

test("the app refuses to start with an invalid seed", async () => {
  await assert.rejects(
    buildApp({ seedEventTypes: [{ title: " ", durationMinutes: 30 }] }),
    (error) => error instanceof DomainError && error.code === "invalid_input",
  );
});

test("the API is not served without the /api prefix", async (t) => {
  const app = await buildApp({ seedEventTypes: [] });
  t.after(() => app.close());

  const response = await app.inject({ method: "GET", url: "/health" });

  assert.equal(response.statusCode, 404);
});

for (const method of ["GET", "POST", "PUT", "DELETE"] as const) {
  test(`${method} of an unknown /api path returns not_found`, async (t) => {
    const app = await buildApp({ seedEventTypes: [] });
    t.after(() => app.close());

    const response = await app.inject({ method, url: "/api/unknown" });

    assert.equal(response.statusCode, 404);
    assert.equal(response.json().code, "not_found");
    assert.equal(typeof response.json().message, "string");
  });
}

// No operation throws yet, so these tests add their own routes to reach the error handler.
const domainErrorStatuses = [
  ["invalid_input", 400],
  ["event_type_not_found", 404],
  ["invalid_slot", 422],
  ["slot_taken", 409],
] as const;

for (const [code, status] of domainErrorStatuses) {
  test(`DomainError ${code} maps to ${status}`, async (t) => {
    const app = await buildApp({ seedEventTypes: [] });
    t.after(() => app.close());
    app.get("/api/test-throw", async () => {
      throw new DomainError(code, "Something is wrong");
    });

    const response = await app.inject({ method: "GET", url: "/api/test-throw" });

    assert.equal(response.statusCode, status);
    assert.deepEqual(response.json(), { code, message: "Something is wrong" });
  });
}

test("an unexpected error returns internal_error without its message", async (t) => {
  const app = await buildApp({ seedEventTypes: [] });
  t.after(() => app.close());
  app.get("/api/test-throw", async () => {
    throw new Error("secret detail");
  });

  const response = await app.inject({ method: "GET", url: "/api/test-throw" });

  assert.equal(response.statusCode, 500);
  assert.equal(response.json().code, "internal_error");
  assert.doesNotMatch(response.json().message, /secret detail/);
});

async function buildAppWithBodyRoute() {
  const app = await buildApp({ seedEventTypes: [] });
  app.post(
    "/api/test-body",
    { schema: { body: { type: "object", required: ["title"] } } },
    async () => ({ ok: true }),
  );
  return app;
}

test("a schema validation error returns invalid_input", async (t) => {
  const app = await buildAppWithBodyRoute();
  t.after(() => app.close());

  const response = await app.inject({ method: "POST", url: "/api/test-body", payload: {} });

  assert.equal(response.statusCode, 400);
  assert.equal(response.json().code, "invalid_input");
  assert.match(response.json().message, /title/);
  assert.deepEqual(Object.keys(response.json()).toSorted(), ["code", "message"]);
});

test("broken JSON returns invalid_input", async (t) => {
  const app = await buildAppWithBodyRoute();
  t.after(() => app.close());

  const response = await app.inject({
    method: "POST",
    url: "/api/test-body",
    headers: { "content-type": "application/json" },
    payload: "{not json",
  });

  assert.equal(response.statusCode, 400);
  assert.equal(response.json().code, "invalid_input");
  assert.deepEqual(Object.keys(response.json()).toSorted(), ["code", "message"]);
});

test("an unsupported content type returns invalid_input", async (t) => {
  const app = await buildAppWithBodyRoute();
  t.after(() => app.close());

  const response = await app.inject({
    method: "POST",
    url: "/api/test-body",
    headers: { "content-type": "text/csv" },
    payload: "title",
  });

  assert.equal(response.statusCode, 400);
  assert.equal(response.json().code, "invalid_input");
});

test("without staticRoot, GET / returns not_found", async (t) => {
  const app = await buildApp({ seedEventTypes: [] });
  t.after(() => app.close());

  const response = await app.inject({ method: "GET", url: "/" });

  assert.equal(response.statusCode, 404);
  assert.equal(response.json().code, "not_found");
});
