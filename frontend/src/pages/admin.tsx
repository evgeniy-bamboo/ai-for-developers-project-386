import { EventTypesSection } from "./admin/event-types.tsx";

/** Upcoming bookings in the wide column, Event types in the narrow one; below it when narrow. */
export function AdminPage() {
  return (
    <>
      <title>Admin · Call Calendar</title>
      <div className="flex flex-col gap-8">
        <h1 className="text-3xl font-bold">Admin</h1>
        <div className="grid gap-8 lg:grid-cols-[1fr_20rem]">
          <section aria-labelledby="admin-bookings" className="flex flex-col gap-3">
            <h2 id="admin-bookings" className="text-lg font-semibold">
              Upcoming bookings
            </h2>
            <p className="rounded-xl border border-dashed p-6 text-sm text-muted-foreground">
              Bookings will show up here soon.
            </p>
          </section>
          <EventTypesSection />
        </div>
      </div>
    </>
  );
}
