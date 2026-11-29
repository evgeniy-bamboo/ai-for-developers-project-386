export type EventTypeData = { title: string; description?: string; durationMinutes: number };

/** Event types created at startup, so the app is usable after every restart. */
export const seedEventTypes: EventTypeData[] = [];
