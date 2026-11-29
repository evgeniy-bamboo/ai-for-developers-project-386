import type { RouteHandlers } from "../generated/fastify.gen.ts";
import type { makeEventTypesList } from "../use-cases/event-types-list.ts";

export function makeEventTypesListController(
  eventTypesList: ReturnType<typeof makeEventTypesList>,
): RouteHandlers["eventTypesList"] {
  return async (_request, reply) => reply.code(200).send(await eventTypesList());
}
