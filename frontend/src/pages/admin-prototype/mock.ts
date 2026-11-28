// PROTOTYPE — throwaway. In-memory stand-in for the generated SDK; shapes follow README "API".

export type EventTypeInput = { title: string; description?: string; durationMinutes: number };
export type EventType = EventTypeInput & { id: string };
export type Booking = {
  id: string;
  eventType: { id: string; title: string; durationMinutes: number };
  startsAt: string;
  endsAt: string;
  email: string;
  name: string;
  notes?: string;
  createdAt: string;
};
export type ApiErrorCode = "invalid_input" | "event_type_not_found" | "internal_error";
export class ApiError extends Error {
  code: ApiErrorCode;
  status: number;
  constructor(status: number, code: ApiErrorCode, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

/** What the next event type mutation does. Set from the prototype bar; resets to "ok" after use. */
export type Scenario = "ok" | ApiErrorCode | "network";
export const scenarios: Scenario[] = [
  "ok",
  "invalid_input",
  "event_type_not_found",
  "internal_error",
  "network",
];

/** How the two list requests behave. */
export type LoadMode = "ok" | "slow" | "error" | "empty";
export const loadModes: LoadMode[] = ["ok", "slow", "error", "empty"];

const MIN = 60_000;
const seededTypes = (): EventType[] => [
  {
    id: "t-intro",
    title: "Intro call",
    description: "A quick hello to see if we are a good fit.",
    durationMinutes: 15,
  },
  {
    id: "t-consult",
    title: "Consultation",
    description: "Half an hour to go through your question in detail.",
    durationMinutes: 30,
  },
  { id: "t-review", title: "Code review", durationMinutes: 60 },
  {
    id: "t-deep",
    title: "Architecture deep dive",
    description:
      "Two hours on your system's design: bring diagrams, constraints and the decisions you are unsure about. We will leave with a written list of next steps.",
    durationMinutes: 120,
  },
];

function at(dayOffset: number, h: number, m: number): Date {
  const d = new Date();
  d.setDate(d.getDate() + dayOffset);
  d.setHours(h, m, 0, 0);
  return d;
}

function seededBookings(): Booking[] {
  const now = Date.now();
  const mk = (
    start: Date,
    type: { id: string; title: string; durationMinutes: number },
    who: { name: string; email: string; notes?: string },
    createdDaysAgo: number,
  ): Booking => ({
    id: crypto.randomUUID(),
    eventType: type,
    startsAt: start.toISOString(),
    endsAt: new Date(start.getTime() + type.durationMinutes * MIN).toISOString(),
    ...who,
    createdAt: new Date(now - createdDaysAgo * 86_400_000 - 3_600_000 * 3).toISOString(),
  });
  const intro = { id: "t-intro", title: "Intro call", durationMinutes: 15 };
  const consult = { id: "t-consult", title: "Consultation", durationMinutes: 30 };
  const review = { id: "t-review", title: "Code review", durationMinutes: 60 };
  const deep = { id: "t-deep", title: "Architecture deep dive", durationMinutes: 120 };
  // Snapshots of types the Admin has since renamed or deleted.
  const oldName = { id: "t-consult", title: "Consult (old name)", durationMinutes: 30 };
  const gone = { id: "t-gone", title: "Pairing session", durationMinutes: 90 };

  // Started 10 minutes ago, ends in 20: still an Upcoming booking.
  const inProgress = new Date(now - 10 * MIN);
  inProgress.setSeconds(0, 0);
  return [
    mk(inProgress, consult, { name: "Ana Souza", email: "ana@example.com" }, 3),
    mk(
      at(1, 9, 0),
      intro,
      { name: "Bob", email: "bob.smith@example.org", notes: "Found you on Hexlet." },
      1,
    ),
    mk(
      at(1, 11, 30),
      deep,
      {
        name: "Chen Wei",
        email: "chen.wei.long.address@subdomain.example.co.uk",
        notes:
          "We are migrating a monolith to services and keep arguing about where the seams go. I will bring the current module graph, our deployment constraints (on-prem, no Kubernetes) and three candidate splits. Mostly I want a second opinion on the data ownership between billing and accounts.",
      },
      2,
    ),
    mk(at(2, 14, 0), gone, { name: "Dmitri Ivanov", email: "dmitri@example.ru" }, 6),
    mk(
      at(4, 10, 0),
      oldName,
      { name: "Eve", email: "eve@example.com", notes: "Booked before the rename." },
      9,
    ),
    mk(at(6, 16, 45), intro, { name: "Fatima Zahra", email: "fz@example.com" }, 0),
    mk(
      at(9, 9, 15),
      review,
      { name: "Gustav", email: "gustav@example.de", notes: "PR link to follow." },
      0,
    ),
    mk(at(13, 17, 30), consult, { name: "Hana", email: "hana@example.jp" }, 0),
  ];
}

let types = seededTypes();
let bookings = seededBookings();
let loadMode: LoadMode = "ok";

export function setLoadMode(m: LoadMode) {
  loadMode = m;
  types = m === "empty" ? [] : seededTypes();
  bookings = m === "empty" ? [] : seededBookings();
}

const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function listDelay() {
  await delay(loadMode === "slow" ? 3000 : 400);
  if (loadMode === "error") throw new ApiError(500, "internal_error", "Internal server error");
}

export async function eventTypesList(): Promise<EventType[]> {
  await listDelay();
  return types.toSorted(
    (a, b) => a.durationMinutes - b.durationMinutes || a.title.localeCompare(b.title),
  );
}

export async function bookingsList(): Promise<Booking[]> {
  await listDelay();
  const now = Date.now();
  return bookings
    .filter((b) => Date.parse(b.endsAt) > now)
    .toSorted((a, b) => a.startsAt.localeCompare(b.startsAt));
}

async function mutation(scenario: Scenario, id?: string) {
  await delay(900);
  switch (scenario) {
    case "network":
      throw new TypeError("Failed to fetch");
    case "internal_error":
      throw new ApiError(500, "internal_error", "Internal server error");
    case "invalid_input":
      throw new ApiError(400, "invalid_input", "body/title must NOT have more than 100 characters");
    case "event_type_not_found":
      if (id) types = types.filter((t) => t.id !== id); // deleted in another tab meanwhile
      throw new ApiError(404, "event_type_not_found", "Event type not found");
    case "ok":
      break;
  }
  if (id && !types.some((t) => t.id === id))
    throw new ApiError(404, "event_type_not_found", "Event type not found");
}

/** Mirrors the use case: limits as sent, then trimmed; blank description omitted. */
function clean(input: EventTypeInput): EventTypeInput {
  const errors = validate(input);
  const first = Object.values(errors)[0];
  if (first) throw new ApiError(400, "invalid_input", first);
  const description = input.description?.trim();
  return {
    title: input.title.trim(),
    ...(description ? { description } : {}),
    durationMinutes: input.durationMinutes,
  };
}

export async function eventTypesCreate(
  input: EventTypeInput,
  scenario: Scenario,
): Promise<EventType> {
  await mutation(scenario);
  const created = { id: crypto.randomUUID(), ...clean(input) };
  types = [...types, created];
  return created;
}

export async function eventTypesUpdate(
  id: string,
  input: EventTypeInput,
  scenario: Scenario,
): Promise<EventType> {
  await mutation(scenario, id);
  const updated = { id, ...clean(input) };
  types = types.map((t) => (t.id === id ? updated : t));
  return updated;
}

export async function eventTypesDelete(id: string, scenario: Scenario): Promise<void> {
  await mutation(scenario, id);
  types = types.filter((t) => t.id !== id);
}

// ---- validation and formatting (the real ones get node:test unit tests) ----

export type FieldErrors = Partial<Record<"title" | "description" | "durationMinutes", string>>;

export function validate(v: EventTypeInput): FieldErrors {
  const e: FieldErrors = {};
  if (!v.title.trim()) e.title = "Enter a title.";
  else if (v.title.length > 100) e.title = `At most 100 characters (now ${v.title.length}).`;
  if ((v.description?.length ?? 0) > 1000)
    e.description = `At most 1000 characters (now ${v.description?.length}).`;
  if (v.durationMinutes % 15 || v.durationMinutes < 15 || v.durationMinutes > 240)
    e.durationMinutes = "15 minutes to 4 hours, in 15-minute steps.";
  return e;
}

export const durations = Array.from({ length: 16 }, (_, i) => (i + 1) * 15);

export const fmtDuration = (m: number) =>
  m < 60 ? `${m} min` : m % 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m / 60} h`;
export const fmtTime = (iso: string) =>
  new Date(iso).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
export const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
export const fmtDateTime = (iso: string) => `${fmtDate(iso)}, ${fmtTime(iso)}`;

/** "Today" / "Tomorrow" / weekday + date, by the browser's local date. */
export function fmtDayHeading(iso: string): string {
  const d = new Date(iso);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const day = new Date(d);
  day.setHours(0, 0, 0, 0);
  const diff = Math.round((day.getTime() - today.getTime()) / 86_400_000);
  const date = d.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });
  return diff === 0 ? `Today · ${date}` : diff === 1 ? `Tomorrow · ${date}` : date;
}

export const isInProgress = (b: Booking) => Date.parse(b.startsAt) <= Date.now();

export function errorText(e: unknown): string {
  if (e instanceof ApiError && e.code === "invalid_input") return e.message;
  if (e instanceof ApiError && e.code === "event_type_not_found")
    return "This event type no longer exists. It may have been deleted in another tab.";
  return "Something went wrong. Please try again.";
}
