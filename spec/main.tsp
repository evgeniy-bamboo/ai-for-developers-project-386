import "@typespec/http";
import "@typespec/openapi";

using Http;
using OpenAPI;

@service(#{ title: "Call Calendar" })
namespace CallCalendar;

model Health {
  status: "ok";
}

@route("/health")
@operationId("healthCheck")
@get
op healthCheck(): Health;

/** What the Admin sends to create or replace an Event type. */
model EventTypeInput {
  @minLength(1)
  @maxLength(100)
  title: string;

  @maxLength(1000)
  description?: string;

  /** A multiple of 15. */
  @minValue(15)
  @maxValue(240)
  durationMinutes: int32;
}

/** A kind of call the Admin offers to Guests. */
model EventType {
  /** Server-generated UUID. */
  id: string;

  ...EventTypeInput;
}

/** Every Event type, by duration, then title. */
@route("/event-types")
@operationId("eventTypesList")
@get
op eventTypesList(): EventType[];

@route("/event-types")
@operationId("eventTypesCreate")
@post
op eventTypesCreate(@body body: EventTypeInput): {
  @statusCode _: 201;
  @body body: EventType;
} | InvalidInput;

/** Replaces the whole Event type: an omitted `description` is cleared. Bookings keep their snapshot. */
@route("/event-types/{id}")
@operationId("eventTypesUpdate")
@put
op eventTypesUpdate(@path id: string, @body body: EventTypeInput):
  | EventType
  | InvalidInput
  | EventTypeNotFound;

/** Bookings of the deleted Event type keep their snapshot. */
@route("/event-types/{id}")
@operationId("eventTypesDelete")
@delete
op eventTypesDelete(@path id: string): NoContentResponse | EventTypeNotFound;

/** A bookable time: an Event type's duration from `startsAt`. */
model Slot {
  startsAt: utcDateTime;
  endsAt: utcDateTime;
}

@error
model InvalidInput {
  @statusCode _: 400;
  code: "invalid_input";
  message: string;
}

@error
model EventTypeNotFound {
  @statusCode _: 404;
  code: "event_type_not_found";
  message: string;
}

/**
 * The bookable Slots of an Event type that start in `[from, to)`, earliest first: inside the
 * Booking window and Working hours, on the 15-minute grid, overlapping no Booking.
 */
@route("/event-types/{id}/slots")
@operationId("slotsList")
@get
op slotsList(@path id: string, @query from: utcDateTime, @query to: utcDateTime):
  | Slot[]
  | InvalidInput
  | EventTypeNotFound;

/** What a Guest sends to book a Slot. */
model BookingInput {
  eventTypeId: string;

  /** Must be the start of one of the Event type's bookable Slots. */
  startsAt: utcDateTime;

  /** Trimmed, then its format is checked. No `format: email`: it would refuse the untrimmed value. */
  @maxLength(254)
  email: string;

  @minLength(1)
  @maxLength(100)
  name: string;

  @maxLength(1000)
  notes?: string;
}

/** A Slot a Guest reserved. `eventType` is a snapshot taken at booking time. */
model Booking {
  /** Server-generated UUID. */
  id: string;

  eventType: BookedEventType;
  startsAt: utcDateTime;
  endsAt: utcDateTime;
  email: string;
  name: string;
  notes?: string;
  createdAt: utcDateTime;
}

/** The Event type as it was when the Slot was booked. */
model BookedEventType {
  id: string;
  title: string;
  durationMinutes: int32;
}

@error
model InvalidSlot {
  @statusCode _: 422;
  code: "invalid_slot";
  message: string;
}

@error
model SlotTaken {
  @statusCode _: 409;
  code: "slot_taken";
  message: string;
}

/**
 * Books a Slot. The Event type must exist, `startsAt` must start one of its Slots in the Booking
 * window and Working hours, and the Slot must overlap no Booking of any Event type.
 */
@route("/bookings")
@operationId("bookingsCreate")
@post
op bookingsCreate(@body body: BookingInput):
  | {
      @statusCode _: 201;
      @body body: Booking;
    }
  | InvalidInput
  | EventTypeNotFound
  | InvalidSlot
  | SlotTaken;

/** The Upcoming bookings: every Booking with `endsAt` after now, by `startsAt`. */
@route("/bookings")
@operationId("bookingsList")
@get
op bookingsList(): Booking[];
