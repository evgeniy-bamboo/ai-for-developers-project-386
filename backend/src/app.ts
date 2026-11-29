import { join, resolve, sep } from "node:path";
import { fastifyStatic } from "@fastify/static";
import Fastify from "fastify";
import type { FastifyServerOptions } from "fastify";
import { fastifyOpenapiGlue } from "fastify-openapi-glue";
import {
  makeBookingsCreateController,
  makeBookingsListController,
} from "./controllers/bookings.ts";
import {
  makeEventTypesCreateController,
  makeEventTypesDeleteController,
  makeEventTypesListController,
  makeEventTypesUpdateController,
} from "./controllers/event-types.ts";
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
import { makeBookingsCreate } from "./use-cases/bookings-create.ts";
import { makeBookingsList } from "./use-cases/bookings-list.ts";
import { makeEventTypesCreate } from "./use-cases/event-types-create.ts";
import { makeEventTypesDelete } from "./use-cases/event-types-delete.ts";
import { makeEventTypesList } from "./use-cases/event-types-list.ts";
import { makeEventTypesUpdate } from "./use-cases/event-types-update.ts";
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

function isApiPath(url: string): boolean {
  const path = url.split("?", 1)[0];
  return path === "/api" || path.startsWith("/api/");
}

type AppOptions = FastifyServerOptions & {
  clock?: Clock;
  /** IANA time zone of the Admin (`ADMIN_TZ`). */
  timeZone?: string;
  seedEventTypes?: EventTypeData[];
  /** Directory of the built frontend (`STATIC_DIR`). Without it only the API is served. */
  staticRoot?: string;
};

export async function buildApp({
  clock = systemClock,
  timeZone = "UTC",
  seedEventTypes = defaultSeedEventTypes,
  staticRoot,
  ...fastifyOptions
}: AppOptions = {}) {
  const eventTypes = makeEventTypeRepository();
  const bookings = makeBookingRepository();
  const eventTypesCreate = makeEventTypesCreate({ eventTypes });
  const eventTypesList = makeEventTypesList({ eventTypes });
  const eventTypesUpdate = makeEventTypesUpdate({ eventTypes });
  const eventTypesDelete = makeEventTypesDelete({ eventTypes });
  const slotsList = makeSlotsList({ eventTypes, bookings, clock, timeZone });
  const bookingsCreate = makeBookingsCreate({ eventTypes, bookings, clock, timeZone });
  const bookingsList = makeBookingsList({ bookings, clock });
  // Through the use case, so the seeds are validated like any other input.
  for (const seed of seedEventTypes) await eventTypesCreate(seed);

  const app = Fastify(fastifyOptions);
  const serviceHandlers: RouteHandlers = {
    healthCheck,
    eventTypesList: makeEventTypesListController(eventTypesList),
    eventTypesCreate: makeEventTypesCreateController(eventTypesCreate),
    eventTypesUpdate: makeEventTypesUpdateController(eventTypesUpdate),
    eventTypesDelete: makeEventTypesDeleteController(eventTypesDelete),
    slotsList: makeSlotsListController(slotsList),
    bookingsCreate: makeBookingsCreateController(bookingsCreate),
    bookingsList: makeBookingsListController(bookingsList),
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
  app.setNotFoundHandler((request, reply) => {
    if (
      staticRoot !== undefined &&
      (request.method === "GET" || request.method === "HEAD") &&
      !isApiPath(request.url)
    ) {
      // The SPA routes every other page path, including its "Page not found".
      return reply.code(200).sendFile("index.html");
    }
    return reply.code(404).send({ code: "not_found", message: "Route not found" });
  });
  await app.register(fastifyOpenapiGlue, { specification, serviceHandlers, prefix: "api" });
  if (staticRoot !== undefined) {
    const root = resolve(staticRoot);
    const assetsDir = join(root, "assets") + sep;
    await app.register(fastifyStatic, {
      root,
      cacheControl: false,
      setHeaders(reply, filePath) {
        // Vite puts content-hashed files in assets/; any other file can change in place.
        reply.header(
          "cache-control",
          filePath.startsWith(assetsDir) ? "public, max-age=31536000, immutable" : "no-cache",
        );
      },
    });
  }

  return app;
}
