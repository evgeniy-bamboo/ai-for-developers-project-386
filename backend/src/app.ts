import { join } from "node:path";
import Fastify from "fastify";
import type { FastifyServerOptions } from "fastify";
import { fastifyOpenapiGlue } from "fastify-openapi-glue";
import { makeEventTypesListController } from "./controllers/event-types.ts";
import { healthCheck } from "./controllers/health.ts";
import { makeSlotsListController } from "./controllers/slots.ts";
import { systemClock } from "./domain/clock.ts";
import type { Clock } from "./domain/clock.ts";
import { DomainError } from "./domain/errors.ts";
import type { DomainErrorCode } from "./domain/errors.ts";
import { seedEventTypes as defaultSeedEventTypes } from "./domain/event-types.ts";
import type { EventTypeData } from "./domain/event-types.ts";
import type { RouteHandlers } from "./generated/fastify.gen.ts";
import { makeBookingRepository } from "./repositories/bookings.ts";
import { makeEventTypeRepository } from "./repositories/event-types.ts";
import { makeEventTypesCreate } from "./use-cases/event-types-create.ts";
import { makeEventTypesList } from "./use-cases/event-types-list.ts";
import { makeSlotsList } from "./use-cases/slots-list.ts";

const specification = join(import.meta.dirname, "../../spec/openapi.yaml");

const statusByCode: Record<DomainErrorCode, number> = {
  invalid_input: 400,
  event_type_not_found: 404,
  invalid_slot: 422,
  slot_taken: 409,
};

/** Fastify's own 4xx: schema validation, broken JSON, unsupported media type and the like. */
function isFastifyClientError(error: unknown): error is Error {
  if (!(error instanceof Error) || !("statusCode" in error)) return false;
  const { statusCode } = error;
  return typeof statusCode === "number" && statusCode >= 400 && statusCode < 500;
}

type AppOptions = FastifyServerOptions & {
  clock?: Clock;
  /** IANA time zone of the Admin (`ADMIN_TZ`). */
  timeZone?: string;
  seedEventTypes?: EventTypeData[];
};

export async function buildApp({
  clock = systemClock,
  timeZone = "UTC",
  seedEventTypes = defaultSeedEventTypes,
  ...fastifyOptions
}: AppOptions = {}) {
  const eventTypes = makeEventTypeRepository();
  const bookings = makeBookingRepository();
  const eventTypesCreate = makeEventTypesCreate({ eventTypes });
  const eventTypesList = makeEventTypesList({ eventTypes });
  const slotsList = makeSlotsList({ eventTypes, bookings, clock, timeZone });
  // Through the use case, so the seeds are validated like any other input.
  for (const seed of seedEventTypes) await eventTypesCreate(seed);

  const app = Fastify(fastifyOptions);
  const serviceHandlers: RouteHandlers = {
    healthCheck,
    eventTypesList: makeEventTypesListController(eventTypesList),
    slotsList: makeSlotsListController(slotsList),
  };

  app.setErrorHandler((error, request, reply) => {
    if (error instanceof DomainError) {
      return reply
        .code(statusByCode[error.code])
        .send({ code: error.code, message: error.message });
    }
    if (isFastifyClientError(error)) {
      return reply.code(400).send({ code: "invalid_input", message: error.message });
    }
    request.log.error(error);
    return reply.code(500).send({ code: "internal_error", message: "Internal server error" });
  });
  app.setNotFoundHandler((_request, reply) =>
    reply.code(404).send({ code: "not_found", message: "Route not found" }),
  );
  await app.register(fastifyOpenapiGlue, { specification, serviceHandlers, prefix: "api" });

  return app;
}
