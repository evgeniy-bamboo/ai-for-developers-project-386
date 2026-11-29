import type { RouteHandlers } from "../generated/fastify.gen.ts";
import type { makeEventTypesCreate } from "../use-cases/event-types-create.ts";
import type { makeEventTypesDelete } from "../use-cases/event-types-delete.ts";
import type { makeEventTypesList } from "../use-cases/event-types-list.ts";
import type { makeEventTypesUpdate } from "../use-cases/event-types-update.ts";

export function makeEventTypesListController(
  eventTypesList: ReturnType<typeof makeEventTypesList>,
): RouteHandlers["eventTypesList"] {
  return async (_request, reply) => reply.code(200).send(await eventTypesList());
}

export function makeEventTypesCreateController(
  eventTypesCreate: ReturnType<typeof makeEventTypesCreate>,
): RouteHandlers["eventTypesCreate"] {
  return async (request, reply) => reply.code(201).send(await eventTypesCreate(request.body));
}

export function makeEventTypesUpdateController(
  eventTypesUpdate: ReturnType<typeof makeEventTypesUpdate>,
): RouteHandlers["eventTypesUpdate"] {
  return async (request, reply) =>
    reply.code(200).send(await eventTypesUpdate({ id: request.params.id, input: request.body }));
}

export function makeEventTypesDeleteController(
  eventTypesDelete: ReturnType<typeof makeEventTypesDelete>,
): RouteHandlers["eventTypesDelete"] {
  return async (request, reply) => {
    await eventTypesDelete(request.params);
    return reply.code(204).send();
  };
}
