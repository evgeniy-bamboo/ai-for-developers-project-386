/** A Guest's call with the Admin. `eventType` is a snapshot taken at booking time. */
export type Booking = {
  id: string;
  eventType: { id: string; title: string; durationMinutes: number };
  startsAt: Temporal.Instant;
  endsAt: Temporal.Instant;
  email: string;
  name: string;
  notes?: string;
  createdAt: Temporal.Instant;
};
