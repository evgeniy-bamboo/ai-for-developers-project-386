import type { RouteHandlers } from "../generated/fastify.gen.ts";
import type { makeBookingsCreate } from "../use-cases/bookings-create.ts";

export function makeBookingsCreateController(
  bookingsCreate: ReturnType<typeof makeBookingsCreate>,
): RouteHandlers["bookingsCreate"] {
  return async (request, reply) => reply.code(201).send(await bookingsCreate(request.body));
}
