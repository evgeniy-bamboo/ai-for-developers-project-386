import type { RouteHandlers } from "../generated/fastify.gen.ts";
import type { makeSlotsList } from "../use-cases/slots-list.ts";

export function makeSlotsListController(
  slotsList: ReturnType<typeof makeSlotsList>,
): RouteHandlers["slotsList"] {
  return async (request, reply) =>
    reply.code(200).send(await slotsList({ ...request.params, ...request.query }));
}
