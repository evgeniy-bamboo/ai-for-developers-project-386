// API contract tests: the live server over real HTTP, every response checked
// against openapi.yaml. Node runs each test file in its own process, so all
// contract tests live in this file and the coverage test below sees every hit.
// Add new tests above the coverage test, which must stay last.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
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
