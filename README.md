# Call Calendar

[![hexlet-check](https://github.com/evgeniy-bamboo/ai-for-developers-project-386/actions/workflows/hexlet-check.yml/badge.svg)](https://github.com/evgeniy-bamboo/ai-for-developers-project-386/actions)

Simplified cal.com: guests book calls with a single admin. No registration or authentication; the admin page is open to anyone.

[Hexlet](https://ru.hexlet.io/programs/ai-for-developers) study project. [Demo of expected behavior](https://files.hexlet.app/a/2ipc5m).

**Live app: <https://call-calendar-hfel.onrender.com>** (Render free instance: the first request after idle takes up to a minute; see **Hosting**).

## User flows

| Path | Page |
| --- | --- |
| `/` | Home page: tells about the service. Static, no API calls. |
| `/book` | Booking page: all steps of booking a call |
| `/admin` | Admin page |
| other | "Page not found" |

Every page has a header (logo → home page, "Book a call" → booking page) and a footer ("Admin" → admin page).

### Guest: book a call

The booking page is one page with three numbered sections: **Event type**, **Date and time**, **Your details**. A completed section collapses to a one-line summary with a "Change" button; a section not yet reachable shows only its title, dimmed.

1. Home page leads to the booking page.
2. Event type: the event types (title, description, duration), by duration then title. Guest picks one.
3. Date and time: a calendar opens on the month of the picked date, else of the first date with slots. Only dates with available slots are selectable; all others are disabled. Guest picks a date; its slots are shown, grouped into morning and afternoon by local time. Guest clicks one.
4. Your details: email (required), name (required), notes (optional). Guest confirms.
5. Confirmation replaces the page: event type, local start and end time, name, email, notes, and "Book another call".

On error: `slot_taken` or `invalid_slot` → show it, refresh the slots and reopen **Date and time** on the same date; `event_type_not_found` → show it and return to the event types; `invalid_input` → show it in the form; anything else, including network failure → show a generic error and keep the form. Entered details are kept through every error.

The picks live in the URL (`/book?type=&date=&slot=`), replacing the history entry, so reload and shared links keep them and Back leaves the page. A value that no longer matches (unknown event type, date without slots, slot no longer offered) is dropped once the data loads; an unknown event type also shows the `event_type_not_found` message.

### Admin

Single page with two sections: **Upcoming bookings** in a wide column and **Event types** in a narrow one beside it. On narrow screens the event types go below.

- **Upcoming bookings**: bookings that have not ended, earliest first, grouped by local date under a heading ("Today", "Tomorrow", else weekday and date). Each shows the local start and end time, the event type title and duration from the booking's snapshot, guest name and email, notes in full, and the created date and time. A booking that has already started is marked "In progress". None → "Nothing booked yet".
- **Event types**: cards in the server's order, each with title, duration, description (cut to three lines), and Edit and Delete buttons. An "Add event type" button sits above the cards. None → a note that guests cannot book until one is added.
  - Create and edit: the card, or the "Add event type" button, turns into a form in place: title, description, and duration from a dropdown of 15 minutes to 4 hours in 15-minute steps (default 30 minutes). Title and description show character counters. Field errors per **Input limits** appear after the first submit, then update as the Admin types.
  - Delete: the card asks "Delete this event type? Existing bookings keep their details." with Delete and Keep.
  - Saves and deletes wait for the server; the list does not change before it answers. The form or the question stays open, showing "Saving…" or "Deleting…", and closes on success. Meanwhile the other Add, Edit and Delete buttons are disabled. Only one form or question is open at a time.

On error: `invalid_input` → show it in the form; `event_type_not_found` on save → close the form, say the event type no longer exists and refresh the list; `event_type_not_found` on delete → treat as deleted; anything else, including network failure → show a generic error in the form or the question and keep the entered values.

While a section loads it shows placeholders. If it fails to load, it shows an error with "Retry"; the other section is unaffected.

## Business rules

- Working hours: Mon–Fri 09:00–18:00 wall-clock time in `ADMIN_TZ` (env, IANA name, default `UTC`), so they follow DST. Empty `ADMIN_TZ` counts as unset. Invalid `ADMIN_TZ`, including an offset like `+03:00` → the backend fails to start.
- Slots start every 15 minutes and must end within working hours.
- A slot is available only if it overlaps no booking of any duration. Back-to-back is allowed.
- Booking window: tomorrow through +14 days, by calendar date in `ADMIN_TZ`. Only the backend computes it, so guests in other time zones may be offered slots on their local today.
- Slots are requested by event type and a UTC range `[from, to)`, matched on slot start. The backend returns only bookable slots.
- The calendar requests `[now, now + 16 days)` and groups slots by the guest's local date. It has no window or working-hours logic of its own.
- Event type: server-generated id, title, optional description, duration (a multiple of 15 minutes, 15–240). Titles need not be unique.
- The backend seeds a few event types at startup (e.g. "Intro call" 15m, "Consultation" 30m). The admin may edit or delete them like any other.
- A booking keeps its event type id and a snapshot of the type's title and duration. Editing or deleting an event type never changes existing bookings; overlap uses each booking's own interval.
- If there are no event types, the booking page says so.
- The backend re-validates every booking: input, event type, window, working hours, slot grid, overlap.
- API dates are ISO 8601 UTC. UI shows the browser's local time.

### Input limits

- Email: valid format, up to 254 characters.
- Name: 1–100 characters, not blank.
- Notes: up to 1000 characters; blank = omitted.
- Event type title: 1–100 characters, not blank.
- Event type description: up to 1000 characters; blank = omitted.
- Limits apply as sent; values are then trimmed before saving.

### Errors

Error body: `{ code, message }`. Checks run in table order.

| Status | `code` | When |
| --- | --- | --- |
| 400 | `invalid_input` | Malformed request, input limits, event type duration not allowed, `from` not before `to` |
| 404 | `event_type_not_found` | Unknown or deleted event type (listing slots, booking, edit, delete) |
| 422 | `invalid_slot` | Outside the booking window or working hours, or off the slot grid |
| 409 | `slot_taken` | Overlaps an existing booking |

Outside these checks: unknown route → 404 `not_found`; unexpected failure → 500 `internal_error`.

## API

Paths below are spec paths. The backend serves them under `/api` (e.g. `GET /api/health`).

| Method and path | `operationId` | Success | Errors |
| --- | --- | --- | --- |
| `GET /health` | `healthCheck` | 200 `Health` | |
| `GET /event-types` | `eventTypesList` | 200 `EventType[]`, by duration then title | |
| `POST /event-types` | `eventTypesCreate` | 201 `EventType` | 400 |
| `PUT /event-types/{id}` | `eventTypesUpdate` | 200 `EventType` | 400, 404 |
| `DELETE /event-types/{id}` | `eventTypesDelete` | 204, no body | 404 |
| `GET /event-types/{id}/slots?from&to` | `slotsList` | 200 `Slot[]`, earliest first | 400, 404 |
| `POST /bookings` | `bookingsCreate` | 201 `Booking` | 400, 404, 422, 409 |
| `GET /bookings` | `bookingsList` | 200 `Booking[]`: Upcoming bookings, earliest first | |

```
EventTypeInput { title, description?, durationMinutes }
EventType      { id, title, description?, durationMinutes }
Slot           { startsAt, endsAt }
BookingInput   { eventTypeId, startsAt, email, name, notes? }
Booking        { id, eventType: { id, title, durationMinutes }, startsAt, endsAt,
                 email, name, notes?, createdAt }
Error          { code, message }
```

- Ids are server-generated UUID strings. The `{id}` path parameter is a plain string, so any unknown id → 404.
- `PUT` replaces the whole event type: an omitted `description` is cleared.
- Durations are integer minutes. Times are `utcDateTime`; the backend computes `endsAt`.
- `Booking.eventType` is the snapshot taken at booking time.
- Optional text is absent when blank, never `null`. Email is trimmed only, not lowercased.
- Lists are bare arrays, sorted by the server, without pagination. `from` and `to` are required; the range has no maximum.
- Each operation declares only its own error statuses, with `code` narrowed to that status's codes. `not_found` and `internal_error` are not declared.
- The spec carries every input limit JSON Schema can express. Use cases re-validate all of them, plus the rest: not blank after trimming, duration a multiple of 15, `from` before `to`.

## Technical requirements

Node.js 26+, npm workspaces, TypeScript 6.x (stable `@hey-api/openapi-ts` fails on 7), ESM.

```
spec/      TypeSpec → openapi.yaml
backend/   Fastify API
frontend/  React + shadcn/ui SPA
```

### API contract

- TypeSpec in `spec/` is the only source of truth. Change it first.
- `openapi.yaml` is generated and committed; never edit it by hand.
- `fastify-openapi-glue` registers routes and validation from `openapi.yaml`; `operationId` = controller method. No hand-written routes.
- Every operation sets an explicit camelCase `@operationId`, e.g. `bookingsCreate`. The default `Bookings_create` does not match the generated handler names.
- `@hey-api/openapi-ts` generates code from `openapi.yaml`; it is committed, never edited by hand:
  - frontend: client SDK (fetch client, types) and TanStack Query options;
  - backend: API types and `RouteHandlers` (`fastify` plugin). No other code.
- The frontend calls the API only through the generated SDK. No hand-written `fetch` or API types.

### TypeScript

- `tsc --noEmit` is for type checking only.
- Use `import type`.
- Erasable syntax only (`erasableSyntaxOnly`): no enums, runtime namespaces, parameter properties or decorators. JSX is allowed in `frontend/` only.
- Backend: no transpile/bundle step; Node.js runs `.ts` directly. Use `.ts` import extensions.
- Frontend: Vite bundles. Modules tested with `node:test` contain no JSX and use relative imports with `.ts` extensions, not the `@/` alias.

### Testing

- Node.js built-ins (`node --test`, `node:test` including `mock`, `node:assert/strict`) for unit and API tests. These exceptions, nothing else (see `docs/adr/0002-test-tool-exceptions.md`):
  - `e2e/`: Playwright Test (`@playwright/test`, Chromium) drives a browser against the real server.
  - `backend/`: `ajv` + `ajv-formats` validate API responses against `openapi.yaml` in contract tests.
  - `backend/`: `yaml` parses `openapi.yaml` for the contract tests. Parser only; nothing else may use it.
- Frontend: unit tests cover pure logic (e.g. grouping slots by local date). No component tests.
- API contract tests (`backend/`, `node:test`): `buildApp({ clock })` with a fixed clock, over real HTTP (`listen` + `fetch`). A helper checks every response's status and body against that operation's response schema in `openapi.yaml` and fails on a status the operation does not declare. A test reads `openapi.yaml` and fails unless every operation × declared status was hit. They cover:
  - overlap: 60 min at 10:00 then 30 min at 10:30 → 409, the reverse order → 409, back-to-back 10:00–11:00 and 11:00 → 201, a booking of one type blocking slots of another;
  - two simultaneous `POST /bookings` for one slot → exactly one 201 and one 409;
  - slots exclude booked intervals; every error code; unknown `/api/*` → 404 `not_found`; the SPA fallback when `staticRoot` is given.
- Browser e2e (`e2e/` workspace):
  - Playwright's `webServer` runs `vite build` output through `node backend/src/server.ts` with `STATIC_DIR=frontend/dist`, `PORT=4100`, `ADMIN_TZ=UTC`, `reuseExistingServer: false`. No mocked API responses, no fake clock: the server uses the real clock.
  - The browser runs with `timezoneId: "UTC"`, so local times equal working-hours times.
  - One server, one worker, no retries. Each scenario gets its own date (the n-th weekday of the window, counted from the day after tomorrow so a run crossing midnight stays inside it) and creates its own event types through the API.
  - API setup uses Playwright's `request` through `e2e/api.ts`, typed with `import type` from `frontend/src/generated`. e2e imports nothing else from other workspaces.
  - Scenarios: (1) home → "Book a call" → seeded type → date → slot → details → confirmation, then `/admin` shows the booking; (2) the admin creates an event type in the UI and it appears on `/book`; (3) partial-overlap conflict: the guest picks 10:30 of a 30-min type, the test books 60 min at 10:00 through the API, the guest confirms → the `slot_taken` message, refreshed slots without 10:30, details kept.
  - Rules that depend on time (window edges, weekends, DST) are tested in use cases and API tests, not in e2e.
- `mise run test:e2e` depends on `build` and `install:browsers` (`playwright install chromium`, with `--with-deps` when `CI` is set). It is part of `check` (push hook, CI), not `check:commit`. The e2e script is named `e2e`, not `test`, so `npm test --workspaces` skips it.
- CI caches `~/.cache/ms-playwright` keyed on the `@playwright/test` version, uploads Playwright traces on failure, and has a 15-minute timeout.

### Backend

- Controller → use case → repository interface.
- Controllers only map HTTP to use cases. No business logic.
- Controllers are typed as the generated `RouteHandlers` and reply with `reply.code(status).send(body)`; returning the body directly fails type checking.
- One use case per file, one per `operationId` (except `healthCheck`), named after it: `use-cases/bookings-create.ts`. No Fastify imports.
- A use case is a factory: `makeBookingsCreate(deps)` returns `async (input) => output`. Deps (repositories, clock, `ADMIN_TZ`) are injected.
- Use cases take the generated input types as received and return the generated response types. They parse, trim and re-validate inside, and use `Temporal.Instant` internally. Controllers pass through.
- Use cases throw `DomainError(code, message)` (`domain/errors.ts`). One Fastify error handler maps `code` to status per **Errors**.
- Clock: `() => Temporal.Instant`, injected. `server.ts` reads and validates `ADMIN_TZ`.
- `domain/` holds the shared types, errors, input parsers, overlap, seed list and one slot-grid function: every slot in the booking window and working hours. Listing slots and booking both use it.
- Storage is in-memory behind async repository interfaces; data is lost on restart.
  - Event type repository: `list`, `get`, `create`, `update`, `delete`; `update` and `delete` return `false` if not found. It generates ids. Use cases sort.
  - Booking repository: `add` (returns the booking or `"overlap"`) and `listEndingAfter(instant)`. It generates ids.
- The booking repository checks overlap and inserts as one atomic operation: no `await` between the check and the insert.
- `buildApp({ clock, timeZone, seedEventTypes, staticRoot, ...fastifyOptions })` is the composition root. It seeds through the create use case, so seeds are validated. It registers the routes with openapi-glue under `prefix: "/api"`.
- Custom Fastify error and not-found handlers produce every error body. Fastify's own 4xx errors (schema validation, broken JSON, etc.) → 400 `invalid_input`.
- Static frontend: only when `staticRoot` is given, `app.ts` serves it with `@fastify/static`. Without it (dev, tests) the backend serves the API only.

  | Request | Response |
  | --- | --- |
  | known `/api/...` route | the API |
  | unknown `/api/...` path, any method | 404 `not_found` |
  | `GET` of a file in `staticRoot` | the file |
  | any other `GET` or `HEAD` | `index.html`, 200 (the SPA shows "Page not found") |
  | any other method | 404 `not_found` |

  Hashed `assets/*`: `Cache-Control: public, max-age=31536000, immutable`. `index.html` and other files: `no-cache`.
- `server.ts` reads env, validates it and fails to start on a bad value:
  - `PORT`: default 3000. Listens on `0.0.0.0`.
  - `ADMIN_TZ`: see **Business rules**.
  - `STATIC_DIR`: passed as `staticRoot`. Set but missing, or without `index.html` → fails to start.
- `server.ts` handles SIGTERM and SIGINT: `app.close()`, then exit.
- Every use case has unit tests, using the real in-memory repositories and a fixed clock. `app.test.ts` covers controllers and error mapping through `inject`.

### Frontend

- Separate workspace; talks to the backend only through the HTTP API.
- React, React Router (declarative mode), Vite, Tailwind CSS, shadcn/ui. Client-rendered SPA: no server rendering.
- Build UI from shadcn/ui components. They live in `frontend/src/components/ui/`, are added with the shadcn CLI and may be edited.
- Server state: TanStack Query with the generated options. No other state library.
- Generated SDK uses `baseUrl: "/api"`. Spec paths have no `/api` prefix; the backend mounts them under `/api`.
- Development: Vite dev server proxies `/api/*` to the backend unchanged.
- Production: `vite build`; the backend serves `dist/` (see **Backend**). No separate frontend server.

### Docker

One container, one process, no external dependencies. Works on any host that runs a Dockerfile; see **Hosting**.

- Root `Dockerfile`, multi-stage, base `node:26-slim` (major matches `mise.toml`).
  - Build stage: `npm ci`, `vite build`.
  - Runtime stage: backend production dependencies only; copies `backend/src`, `spec/openapi.yaml` and `frontend/dist`, keeping the repo layout. `USER node`, `CMD ["node", "backend/src/server.ts"]`. No TypeScript build.
- Image env: `NODE_ENV=production`, `PORT=8080`, `STATIC_DIR` = the copied `frontend/dist`; `EXPOSE 8080`. The host may override `PORT` and sets `ADMIN_TZ`. No `HEALTHCHECK`: hosts probe `/api/health`.
- `.dockerignore` excludes `node_modules`, `dist`, `.git`.
- `mise run docker:smoke` (manual, not in `check`: Docker is not pinned): builds the image, runs it with `PORT=8080`, expects 200 from `/` and `/api/health`, removes the container.

### Hosting

- Render, from the Blueprint `render.yaml`: one free Docker web service, region Frankfurt, `ADMIN_TZ=UTC`, health check `/api/health`. Render sets `PORT`.
- Deploys on every push to `main` (`autoDeployTrigger: commit`).
- Free instances sleep when idle. Data kept in memory is lost on sleep and on each deploy.
- Service `call-calendar-hfel`, public URL <https://call-calendar-hfel.onrender.com>. Render adds the suffix to the Blueprint name.
- Deploy from scratch: Render Dashboard → *New* → *Blueprint*, pick this repository; Render reads `render.yaml` and creates the service. Later deploys need only a push to `main`.

#### Render MCP

The [Render MCP server](https://render.com/docs/mcp-server) (`https://mcp.render.com/mcp`) lets a coding agent inspect and manage the service: list services and deploys, read logs and metrics, trigger a deploy, change env vars. It is not in `.mcp.json`, because it needs a personal credential. It acts on your whole Render workspace, including destructive actions.

Connect it to Claude Code one of two ways:

- OAuth (interactive): run `/plugin install render@claude-plugins-official`, then `/reload-plugins`. The first Render tool call opens the browser to authorize your account. The plugin also adds Render's skills.
- API key (non-interactive, e.g. CI): create a key in [Account Settings](https://dashboard.render.com/u/settings#api-keys), put it in the `RENDER_API_KEY` environment variable, then run:

  ```sh
  claude mcp add --transport http render https://mcp.render.com/mcp --header "Authorization: Bearer $RENDER_API_KEY"
  ```

  The shell expands the key, and Claude Code saves it in your user config (`~/.claude.json`), outside the repository.

Verify: ask the agent to list Render services; it should show `call-calendar-hfel`. An empty list means the wrong workspace is selected: ask the agent to select the one that owns the service.

### Releases

- release-please (`.github/workflows/release-please.yml`, on push to `main`) opens a release PR from Conventional Commits: it bumps the root `package.json` version and updates `CHANGELOG.md`. Merging it tags the release. Config: `release-please-config.json` (one root package, `release-type: node`) and `.release-please-manifest.json`.
- It uses `GITHUB_TOKEN`, so the repo setting "Allow GitHub Actions to create and approve pull requests" must be on. CI does not run on these PRs; they change only the version and the changelog.

### MCP

`.mcp.json` configures [`chrome-devtools-mcp`](https://github.com/ChromeDevTools/chrome-devtools-mcp) at a pinned version, so a coding agent can drive the running app in Chrome: open pages, click, fill forms, read the console and network requests, take screenshots. It needs no secrets.

- Requires Chrome installed locally. The server starts its own browser with a temporary profile (`--isolated`) and sends no usage statistics.
- Enable: Claude Code reads `.mcp.json` at startup and asks once to approve the project's servers; `/mcp` shows their state. Other MCP clients can copy the `chrome-devtools` entry.
- Use: start the app with `mise daemons start`, then ask the agent to open `http://localhost:5173`.
- Update: change the pinned version in `.mcp.json`.

## Constraints

Do not edit, rename or delete `.github/workflows/hexlet-check.yml`. Do not rename the repository.
