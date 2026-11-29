import type { RouteHandlers } from "../generated/fastify.gen.ts";
import type { makeBookingsCreate } from "../use-cases/bookings-create.ts";
import type { makeBookingsList } from "../use-cases/bookings-list.ts";

export function makeBookingsCreateController(
  bookingsCreate: ReturnType<typeof makeBookingsCreate>,
): RouteHandlers["bookingsCreate"] {
  return async (request, reply) => reply.code(201).send(await bookingsCreate(request.body));
}

export function makeBookingsListController(
  bookingsList: ReturnType<typeof makeBookingsList>,
): RouteHandlers["bookingsList"] {
  return async (_request, reply) => reply.code(200).send(await bookingsList());
}
