// API contract tests: the live server over real HTTP, every response checked
// against openapi.yaml. Node runs each test file in its own process, so all
// contract tests live in this file and the coverage test below sees every hit.
// Add new tests above the coverage test, which must stay last.
import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { Ajv } from "ajv";
import ajvFormats from "ajv-formats";
import { parse } from "yaml";
import { buildApp } from "./app.ts";

// --- Helper ---------------------------------------------------------------

type ResponseSpec = { content?: Record<string, unknown> };
type OperationSpec = { operationId: string; responses: Record<string, ResponseSpec> };
type OpenApi = { paths: Record<string, Record<string, OperationSpec>> };

const specUri = "openapi.yaml";
const spec: OpenApi = parse(
  await readFile(join(import.meta.dirname, "../../spec/openapi.yaml"), "utf8"),
);

const ajv = new Ajv({ strict: false });
// A CommonJS module: its default export is the plugin.
ajvFormats.default(ajv);
ajv.addSchema(spec, specUri);

const methods = new Set(["get", "put", "post", "delete", "patch"]);

const operations = Object.entries(spec.paths).flatMap(([path, pathItem]) =>
  Object.entries(pathItem)
    .filter(([method]) => methods.has(method))
    .map(([method, operation]) => ({
      method: method.toUpperCase(),
      path,
      pattern: new RegExp(`^/api${path.replaceAll(/\{[^}]+\}/g, "[^/]+")}$`),
      operationId: operation.operationId,
      responses: operation.responses,
    })),
);

/** Every `operationId status` a contract test received. */
const hits = new Set<string>();

function schemaRef(...tokens: string[]) {
  const pointer = tokens
    .map((token) => encodeURIComponent(token.replaceAll("~", "~0").replaceAll("/", "~1")))
    .join("/");
  return `${specUri}#/${pointer}`;
}

type ContractResponse = { status: number; body: unknown };

/**
 * Sends a request and checks the response against the operation in openapi.yaml:
 * the status must be declared, and the body must match its schema.
 */
function contractClient(baseUrl: string) {
  return async function request(
    method: string,
    url: string,
    body?: unknown,
  ): Promise<ContractResponse> {
    const path = new URL(url, baseUrl).pathname;
    const operation = operations.find((op) => op.method === method && op.pattern.test(path));
    if (operation === undefined) assert.fail(`openapi.yaml has no operation for ${method} ${path}`);

    const response = await fetch(new URL(url, baseUrl), {
      method,
      ...(body === undefined
        ? {}
        : { headers: { "content-type": "application/json" }, body: JSON.stringify(body) }),
    });
    const text = await response.text();
    const status = String(response.status);
    const declared = operation.responses[status];
    if (declared === undefined) {
      assert.fail(`${operation.operationId} returned undeclared status ${status}: ${text}`);
    }

    let json: unknown;
    if (declared.content?.["application/json"] === undefined) {
      assert.equal(text, "", `${operation.operationId} ${status} must have no body`);
    } else {
      json = JSON.parse(text);
      const ref = schemaRef(
        "paths",
        operation.path,
        method.toLowerCase(),
        "responses",
        status,
        "content",
        "application/json",
        "schema",
      );
      const validate = ajv.getSchema(ref);
      assert.ok(validate, `no schema at ${ref}`);
      if (!validate(json)) {
        assert.fail(
          `${operation.operationId} ${status} body does not match openapi.yaml: ` +
            `${ajv.errorsText(validate.errors)}\n${text}`,
        );
      }
    }

    hits.add(`${operation.operationId} ${status}`);
    return { status: response.status, body: json };
  };
}

/** A Monday morning, before Working hours in UTC. */
const now = Temporal.Instant.from("2026-06-01T07:00:00Z");

async function startApi(options: Parameters<typeof buildApp>[0] = {}) {
  const app = await buildApp({ clock: () => now, seedEventTypes: [], ...options });
  const baseUrl = await app.listen({ host: "127.0.0.1", port: 0 });
  return { request: contractClient(baseUrl), close: () => app.close() };
}

const api = await startApi();
after(() => api.close());

// --- The helper itself ----------------------------------------------------

test("the helper fails on a status the operation does not declare", async (t) => {
  const app = await buildApp({ seedEventTypes: [] });
  t.after(() => app.close());
  app.addHook("onRequest", async (_request, reply) => reply.code(418).send({ status: "ok" }));
  const request = contractClient(await app.listen({ host: "127.0.0.1", port: 0 }));

  await assert.rejects(request("GET", "/api/health"), /healthCheck returned undeclared status 418/);
});

test("the helper fails on a body that does not match the schema", async (t) => {
  const app = await buildApp({ seedEventTypes: [] });
  t.after(() => app.close());
  app.addHook("onRequest", async (_request, reply) => reply.code(200).send({ status: "down" }));
  const request = contractClient(await app.listen({ host: "127.0.0.1", port: 0 }));

  await assert.rejects(request("GET", "/api/health"), /healthCheck 200 body does not match/);
});

// --- healthCheck ----------------------------------------------------------

test("healthCheck reports ok", async () => {
  const response = await api.request("GET", "/api/health");

  assert.equal(response.status, 200);
  assert.deepEqual(response.body, { status: "ok" });
});

// --- eventTypesList -------------------------------------------------------

test("eventTypesList returns no Event types when none exist", async () => {
  const response = await api.request("GET", "/api/event-types");

  assert.equal(response.status, 200);
  assert.deepEqual(response.body, []);
});

test("eventTypesList returns the Event types by duration, then title", async (t) => {
  const seeded = await startApi({
    seedEventTypes: [
      { title: "Deep dive", description: "An hour on one topic.", durationMinutes: 60 },
      { title: "Review", durationMinutes: 15 },
      { title: "Intro call", durationMinutes: 15 },
    ],
  });
  t.after(() => seeded.close());

  const response = await seeded.request("GET", "/api/event-types");

  assert.equal(response.status, 200);
  assert.ok(Array.isArray(response.body));
  assert.deepEqual(
    response.body.map(({ id: _id, ...rest }: { id: string }) => rest),
    [
      { title: "Intro call", durationMinutes: 15 },
      { title: "Review", durationMinutes: 15 },
      { title: "Deep dive", description: "An hour on one topic.", durationMinutes: 60 },
    ],
  );
});

// --- eventTypesCreate, eventTypesUpdate, eventTypesDelete ------------------

test("eventTypesCreate returns the new Event type, which the list then shows", async (t) => {
  const own = await startApi();
  t.after(() => own.close());

  const created = await own.request("POST", "/api/event-types", {
    title: " Consultation ",
    description: "One question.",
    durationMinutes: 45,
  });

  assert.equal(created.status, 201);
  assert.ok(typeof created.body === "object" && created.body !== null && "id" in created.body);
  assert.deepEqual(created.body, {
    id: created.body.id,
    title: "Consultation",
    description: "One question.",
    durationMinutes: 45,
  });
  assert.deepEqual((await own.request("GET", "/api/event-types")).body, [created.body]);
});

test("eventTypesCreate rejects input the schema or the rules refuse", async () => {
  for (const body of [
    { title: "Call", durationMinutes: 20 },
    { title: "  ", durationMinutes: 30 },
    { title: "Call" },
    { title: "a".repeat(101), durationMinutes: 30 },
  ]) {
    const response = await api.request("POST", "/api/event-types", body);

    assert.equal(response.status, 400, JSON.stringify(body));
  }
});

/** Starts an API with one Event type that has a description. */
async function startWithDescribedType(t: { after: (fn: () => Promise<void>) => void }) {
  const own = await startApi({
    seedEventTypes: [{ title: "Call", description: "A chat.", durationMinutes: 60 }],
  });
  t.after(() => own.close());
  const list = await own.request("GET", "/api/event-types");
  assert.ok(Array.isArray(list.body));
  const [id]: unknown[] = list.body.map((eventType: { id: string }) => eventType.id);
  assert.ok(typeof id === "string");
  return { ...own, id };
}

test("eventTypesUpdate replaces the whole Event type, clearing an omitted description", async (t) => {
  const { request, id } = await startWithDescribedType(t);

  const response = await request("PUT", `/api/event-types/${id}`, {
    title: "Review",
    durationMinutes: 90,
  });

  assert.equal(response.status, 200);
  assert.deepEqual(response.body, { id, title: "Review", durationMinutes: 90 });
  assert.deepEqual((await request("GET", "/api/event-types")).body, [response.body]);
});

test("eventTypesUpdate rejects invalid input", async (t) => {
  const { request, id } = await startWithDescribedType(t);

  const response = await request("PUT", `/api/event-types/${id}`, {
    title: "Review",
    durationMinutes: 300,
  });

  assert.equal(response.status, 400);
});

test("eventTypesUpdate rejects an unknown Event type", async () => {
  const response = await api.request("PUT", "/api/event-types/no-such-id", {
    title: "Review",
    durationMinutes: 30,
  });

  assert.equal(response.status, 404);
});

test("eventTypesDelete removes the Event type, and a second delete finds nothing", async (t) => {
  const { request, id } = await startWithDescribedType(t);

  const deleted = await request("DELETE", `/api/event-types/${id}`);
  const again = await request("DELETE", `/api/event-types/${id}`);

  assert.equal(deleted.status, 204);
  assert.deepEqual((await request("GET", "/api/event-types")).body, []);
  assert.equal(again.status, 404);
});

// --- slotsList ------------------------------------------------------------

/** Starts an API with one Event type and returns it with the API. */
async function startWithEventType(t: { after: (fn: () => Promise<void>) => void }) {
  const seeded = await startApi({ seedEventTypes: [{ title: "Call", durationMinutes: 60 }] });
  t.after(() => seeded.close());
  const list = await seeded.request("GET", "/api/event-types");
  assert.ok(Array.isArray(list.body));
  const [id]: unknown[] = list.body.map((eventType: { id: string }) => eventType.id);
  assert.ok(typeof id === "string");
  return { ...seeded, id };
}

/** The range the calendar asks for: `[now, now + 16 days)`. */
const calendarRange = new URLSearchParams({
  from: now.toString(),
  to: now.add({ hours: 16 * 24 }).toString(),
});

test("slotsList returns the bookable Slots, earliest first", async (t) => {
  const { request, id } = await startWithEventType(t);

  const response = await request("GET", `/api/event-types/${id}/slots?${calendarRange}`);

  assert.equal(response.status, 200);
  assert.ok(Array.isArray(response.body));
  // Tuesday through Monday two weeks later; 60 minutes from 09:00 to 17:00 every 15 minutes.
  assert.equal(response.body.length, 10 * 33);
  assert.deepEqual(response.body.at(0), {
    startsAt: "2026-06-02T09:00:00Z",
    endsAt: "2026-06-02T10:00:00Z",
  });
  assert.deepEqual(response.body.at(-1), {
    startsAt: "2026-06-15T17:00:00Z",
    endsAt: "2026-06-15T18:00:00Z",
  });
});

test("slotsList rejects a range where from is not before to", async (t) => {
  const { request, id } = await startWithEventType(t);
  const range = new URLSearchParams({ from: "2026-06-03T00:00:00Z", to: "2026-06-02T00:00:00Z" });

  const response = await request("GET", `/api/event-types/${id}/slots?${range}`);

  // The schema of each status narrows code, so the status proves it.
  assert.equal(response.status, 400);
});

test("slotsList rejects a malformed or missing date-time", async (t) => {
  const { request, id } = await startWithEventType(t);

  for (const query of ["from=tomorrow&to=2026-06-02T00:00:00Z", "from=2026-06-01T00:00:00Z"]) {
    const response = await request("GET", `/api/event-types/${id}/slots?${query}`);

    assert.equal(response.status, 400, query);
  }
});

test("slotsList rejects an unknown Event type", async () => {
  const response = await api.request("GET", `/api/event-types/no-such-id/slots?${calendarRange}`);

  assert.equal(response.status, 404);
});

// --- bookingsCreate -------------------------------------------------------

/** Starts an API with a 30-minute and a 60-minute Event type. */
async function startWithTwoTypes(t: { after: (fn: () => Promise<void>) => void }) {
  const seeded = await startApi({
    seedEventTypes: [
      { title: "Short", durationMinutes: 30 },
      { title: "Long", durationMinutes: 60 },
    ],
  });
  t.after(() => seeded.close());
  const list = await seeded.request("GET", "/api/event-types");
  assert.ok(Array.isArray(list.body));
  const ids = new Map<string, string>(
    list.body.map((eventType: { id: string; title: string }) => [eventType.title, eventType.id]),
  );
  const short = ids.get("Short");
  const long = ids.get("Long");
  assert.ok(short !== undefined && long !== undefined);
  const book = (eventTypeId: string, startsAt: string, input: Record<string, unknown> = {}) =>
    seeded.request("POST", "/api/bookings", {
      eventTypeId,
      startsAt,
      email: "ada@example.com",
      name: "Ada",
      ...input,
    });
  return { ...seeded, short, long, book };
}

test("bookingsCreate books a Slot", async (t) => {
  const { book, short } = await startWithTwoTypes(t);

  const response = await book(short, "2026-06-02T10:00:00Z", {
    email: "Ada@Example.com",
    name: " Ada ",
    notes: "About engines",
  });

  assert.equal(response.status, 201);
  assert.ok(typeof response.body === "object" && response.body !== null && "id" in response.body);
  const { id: _id, ...booking } = response.body;
  assert.deepEqual(booking, {
    eventType: { id: short, title: "Short", durationMinutes: 30 },
    startsAt: "2026-06-02T10:00:00Z",
    endsAt: "2026-06-02T10:30:00Z",
    email: "Ada@Example.com",
    name: "Ada",
    notes: "About engines",
    createdAt: now.toString(),
  });
});

test("bookingsCreate trims the email before checking its format", async (t) => {
  const { book, short } = await startWithTwoTypes(t);

  const response = await book(short, "2026-06-02T10:00:00Z", { email: " ada@example.com " });

  assert.equal(response.status, 201);
  assert.partialDeepStrictEqual(response.body, { email: "ada@example.com" });
});

test("bookingsCreate accepts an email with no dot in the domain", async (t) => {
  const { book, short } = await startWithTwoTypes(t);

  const response = await book(short, "2026-06-02T10:00:00Z", { email: "a@b" });

  assert.equal(response.status, 201);
  assert.partialDeepStrictEqual(response.body, { email: "a@b" });
});

test("bookingsCreate rejects 30 min at 10:30 inside 60 min at 10:00", async (t) => {
  const { book, short, long } = await startWithTwoTypes(t);
  assert.equal((await book(long, "2026-06-02T10:00:00Z")).status, 201);

  assert.equal((await book(short, "2026-06-02T10:30:00Z")).status, 409);
});

test("bookingsCreate rejects 60 min at 10:00 over 30 min at 10:30", async (t) => {
  const { book, short, long } = await startWithTwoTypes(t);
  assert.equal((await book(short, "2026-06-02T10:30:00Z")).status, 201);

  assert.equal((await book(long, "2026-06-02T10:00:00Z")).status, 409);
});

test("bookingsCreate books back-to-back: 10:00–11:00, then 11:00", async (t) => {
  const { book, short, long } = await startWithTwoTypes(t);
  assert.equal((await book(long, "2026-06-02T10:00:00Z")).status, 201);

  assert.equal((await book(short, "2026-06-02T11:00:00Z")).status, 201);
});

test("bookingsCreate books exactly one of two simultaneous requests for one Slot", async (t) => {
  const { book, short } = await startWithTwoTypes(t);

  const responses = await Promise.all([
    book(short, "2026-06-02T10:00:00Z"),
    book(short, "2026-06-02T10:00:00Z"),
  ]);

  assert.deepEqual(
    responses.map(({ status }) => status).toSorted((a, b) => a - b),
    [201, 409],
  );
});

test("a Booking of one Event type blocks the Slots of another in slotsList", async (t) => {
  const { book, request, short, long } = await startWithTwoTypes(t);
  assert.equal((await book(long, "2026-06-02T10:00:00Z")).status, 201);
  const range = new URLSearchParams({ from: "2026-06-02T09:00:00Z", to: "2026-06-02T12:00:00Z" });

  const response = await request("GET", `/api/event-types/${short}/slots?${range}`);

  assert.equal(response.status, 200);
  assert.ok(Array.isArray(response.body));
  assert.deepEqual(
    response.body.map(({ startsAt }: { startsAt: string }) => startsAt.slice(11, 16)),
    ["09:00", "09:15", "09:30", "11:00", "11:15", "11:30", "11:45"],
  );
});

for (const [why, input] of [
  ["a malformed email", { email: "ada" }],
  ["a blank name", { name: "  " }],
  ["notes over 1000 characters", { notes: "a".repeat(1001) }],
  ["a malformed start", { startsAt: "tomorrow" }],
  ["a missing name", { name: undefined }],
] as const) {
  test(`bookingsCreate rejects ${why}`, async (t) => {
    const { book, short } = await startWithTwoTypes(t);

    assert.equal((await book(short, "2026-06-02T10:00:00Z", input)).status, 400);
  });
}

test("bookingsCreate rejects an unknown Event type", async (t) => {
  const { book } = await startWithTwoTypes(t);

  assert.equal((await book("no-such-id", "2026-06-02T10:00:00Z")).status, 404);
});

for (const [why, startsAt] of [
  ["outside the Booking window", "2026-06-01T10:00:00Z"],
  ["outside Working hours", "2026-06-02T08:00:00Z"],
  ["off the slot grid", "2026-06-02T10:05:00Z"],
] as const) {
  test(`bookingsCreate rejects a start ${why}`, async (t) => {
    const { book, short } = await startWithTwoTypes(t);

    assert.equal((await book(short, startsAt)).status, 422);
  });
}

// --- bookingsList ---------------------------------------------------------

test("bookingsList returns no Bookings when none exist", async () => {
  const response = await api.request("GET", "/api/bookings");

  assert.equal(response.status, 200);
  assert.deepEqual(response.body, []);
});

test("bookingsList returns the Upcoming bookings by start", async (t) => {
  const { book, request, short, long } = await startWithTwoTypes(t);
  const later = await book(short, "2026-06-03T09:00:00Z");
  const earlier = await book(long, "2026-06-02T10:00:00Z");

  const response = await request("GET", "/api/bookings");

  assert.equal(response.status, 200);
  assert.deepEqual(response.body, [earlier.body, later.body]);
});

test("bookingsList keeps the snapshot after its Event type is edited and deleted", async (t) => {
  const { book, request, short } = await startWithTwoTypes(t);
  const booked = await book(short, "2026-06-02T10:00:00Z");

  const updated = await request("PUT", `/api/event-types/${short}`, {
    title: "Renamed",
    durationMinutes: 60,
  });
  const afterUpdate = await request("GET", "/api/bookings");
  const deleted = await request("DELETE", `/api/event-types/${short}`);
  const afterDelete = await request("GET", "/api/bookings");

  assert.equal(updated.status, 200);
  assert.equal(deleted.status, 204);
  assert.deepEqual(afterUpdate.body, [booked.body]);
  assert.deepEqual(afterDelete.body, [booked.body]);
});

// --- Static frontend (staticRoot given) ------------------------------------

const staticRoot = await mkdtemp(join(tmpdir(), "call-calendar-static-"));
await mkdir(join(staticRoot, "assets"));
await writeFile(join(staticRoot, "index.html"), "<!doctype html><title>SPA</title>");
await writeFile(join(staticRoot, "assets", "index-B1a2c3D4.js"), "console.log('app');");
await writeFile(join(staticRoot, "favicon.svg"), "<svg></svg>");

const staticApp = await buildApp({ clock: () => now, seedEventTypes: [], staticRoot });
const staticBaseUrl = await staticApp.listen({ host: "127.0.0.1", port: 0 });
after(async () => {
  await staticApp.close();
  await rm(staticRoot, { recursive: true, force: true });
});

function fetchStatic(path: string, init?: RequestInit) {
  return fetch(new URL(path, staticBaseUrl), init);
}

test("with staticRoot, GET / serves index.html", async () => {
  const response = await fetchStatic("/");

  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^text\/html/);
  assert.equal(await response.text(), "<!doctype html><title>SPA</title>");
});

for (const path of ["/book?type=x&date=2026-06-02", "/admin", "/no/such/page", "/assets/gone.js"]) {
  test(`with staticRoot, GET ${path} falls back to index.html`, async () => {
    const response = await fetchStatic(path);

    assert.equal(response.status, 200);
    assert.match(response.headers.get("content-type") ?? "", /^text\/html/);
    assert.equal(await response.text(), "<!doctype html><title>SPA</title>");
  });
}

test("with staticRoot, HEAD of a page path answers 200", async () => {
  const response = await fetchStatic("/admin", { method: "HEAD" });

  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^text\/html/);
});

test("with staticRoot, GET of a file serves it", async () => {
  const response = await fetchStatic("/favicon.svg");

  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^image\/svg\+xml/);
  assert.equal(await response.text(), "<svg></svg>");
});

test("with staticRoot, hashed assets are cached for a year as immutable", async () => {
  const response = await fetchStatic("/assets/index-B1a2c3D4.js");

  assert.equal(response.status, 200);
  assert.equal(await response.text(), "console.log('app');");
  assert.equal(response.headers.get("cache-control"), "public, max-age=31536000, immutable");
});

for (const path of ["/", "/index.html", "/admin", "/favicon.svg"]) {
  test(`with staticRoot, GET ${path} must be revalidated`, async () => {
    const response = await fetchStatic(path);

    assert.equal(response.status, 200);
    assert.equal(response.headers.get("cache-control"), "no-cache");
  });
}

test("with staticRoot, a known /api route still serves the API", async () => {
  const response = await contractClient(staticBaseUrl)("GET", "/api/health");

  assert.equal(response.status, 200);
  assert.deepEqual(response.body, { status: "ok" });
});

async function assertNotFound(response: Response) {
  assert.equal(response.status, 404);
  const body: unknown = await response.json();
  assert.ok(typeof body === "object" && body !== null);
  assert.deepEqual(Object.keys(body).toSorted(), ["code", "message"]);
  assert.equal("code" in body && body.code, "not_found");
}

for (const method of ["GET", "HEAD", "POST", "PUT", "DELETE"]) {
  for (const path of ["/api", "/api/unknown", "/api/health/extra"]) {
    test(`with staticRoot, ${method} ${path} returns not_found`, async () => {
      const response = await fetchStatic(path, { method });

      assert.equal(response.status, 404);
      if (method !== "HEAD") await assertNotFound(response);
    });
  }
}

for (const path of ["/", "/admin", "/index.html"]) {
  test(`with staticRoot, POST ${path} returns not_found`, async () => {
    await assertNotFound(await fetchStatic(path, { method: "POST" }));
  });
}

// --- Coverage: keep last ---------------------------------------------------

test("contract tests hit every operation and declared status", () => {
  const declared = operations.flatMap((operation) =>
    Object.keys(operation.responses).map((status) => `${operation.operationId} ${status}`),
  );

  assert.deepEqual(
    declared.filter((key) => !hits.has(key)),
    [],
  );
});
