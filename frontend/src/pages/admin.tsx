import { BookingsSection } from "./admin/agenda.tsx";
import { EventTypesSection } from "./admin/event-types.tsx";

/** Upcoming bookings in the wide column, Event types in the narrow one; below it when narrow. */
export function AdminPage() {
  return (
    <>
      <title>Admin · Call Calendar</title>
      <div className="flex flex-col gap-8">
        <h1 className="text-3xl font-bold">Admin</h1>
        <div className="grid gap-8 lg:grid-cols-[1fr_20rem]">
          <BookingsSection />
          <EventTypesSection />
        </div>
      </div>
    </>
  );
}
