// Scenarios import `test` and `expect` from here: `test` adds the `api` fixture for setup.
// Types come from the frontend's generated SDK, as types only; e2e imports no other code
// from other workspaces.
import { test as base, expect, type APIRequestContext, type APIResponse } from "@playwright/test";
import type {
  BookingsCreateData,
  BookingsCreateResponses,
  EventTypesCreateData,
  EventTypesCreateResponses,
  EventTypesListResponses,
} from "../frontend/src/generated/types.gen.ts";

/** Setup calls against the server under test. Add a method for each operation a scenario needs. */
type Api = {
  eventTypesList(): Promise<EventTypesListResponses[200]>;
  eventTypesCreate(input: EventTypesCreateData["body"]): Promise<EventTypesCreateResponses[201]>;
  bookingsCreate(input: BookingsCreateData["body"]): Promise<BookingsCreateResponses[201]>;
};

function makeApi(request: APIRequestContext): Api {
  return {
    eventTypesList: async () => body(await request.get("/api/event-types"), 200),
    eventTypesCreate: async (input) =>
      body(await request.post("/api/event-types", { data: input }), 201),
    bookingsCreate: async (input) =>
      body(await request.post("/api/bookings", { data: input }), 201),
  };
}

/**
 * Fails the scenario unless the server answered `status`; returns the JSON body.
 * The body is not checked against its type: the backend's contract tests do that.
 */
async function body<T>(response: APIResponse, status: number): Promise<T> {
  expect(response.status(), `${response.url()}: ${await response.text()}`).toBe(status);
  const json: T = await response.json();
  return json;
}

export const test = base.extend<{ api: Api }>({
  // Playwright's `use`, renamed: React's lint rules take any `use(…)` for a hook.
  api: async ({ request }, provide) => {
    await provide(makeApi(request));
  },
});

export { expect };
