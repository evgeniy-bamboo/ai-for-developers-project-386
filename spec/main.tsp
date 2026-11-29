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
