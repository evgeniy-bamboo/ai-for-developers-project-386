import { expect, test } from "./api.ts";
import { scenarioDate } from "./dates.ts";

// Scenario 3: someone books an overlapping time while the Guest types their details.
test("a Slot taken while the Guest types is explained, refreshed and the details kept", async ({
  page,
  api,
}) => {
  const date = scenarioDate(3);
  const eventTypes = await api.eventTypesList();
  const short = eventTypes.find(({ durationMinutes }) => durationMinutes === 30);
  const long = eventTypes.find(({ durationMinutes }) => durationMinutes === 60);
  if (!short || !long) throw new Error("The seeds have no 30- and 60-minute Event types");

  await page.goto(`/book?type=${short.id}&date=${date}`);
  const dateTime = page.getByRole("region", { name: "Date and time" });
  await dateTime.getByRole("button", { name: /^10:30\b/ }).click();
  const details = page.getByRole("region", { name: "Your details" });
  await details.getByLabel("Email").fill("ada@example.com");
  await details.getByLabel("Name").fill("Ada Lovelace");
  await details.getByLabel("Notes").fill("About engines");

  await api.bookingsCreate({
    eventTypeId: long.id,
    startsAt: `${date}T10:00:00Z`,
    email: "grace@example.com",
    name: "Grace Hopper",
  });
  await details.getByRole("button", { name: /^Book / }).click();

  await expect(page.getByRole("alert")).toContainText("someone has just booked that time");
  await expect(dateTime.getByRole("button", { name: /^11:00\b/ })).toBeVisible();
  await expect(dateTime.getByRole("button", { name: /^10:30\b/ })).toHaveCount(0);

  await dateTime.getByRole("button", { name: /^11:00\b/ }).click();
  await expect(details.getByLabel("Email")).toHaveValue("ada@example.com");
  await expect(details.getByLabel("Name")).toHaveValue("Ada Lovelace");
  await expect(details.getByLabel("Notes")).toHaveValue("About engines");

  await details.getByRole("button", { name: /^Book / }).click();

  const confirmation = page.getByRole("main");
  await expect(confirmation.getByRole("heading", { name: "You are booked" })).toBeVisible();
  await expect(confirmation).toContainText(`${short.title} · 30 min`);
  await expect(confirmation).toContainText("Ada Lovelace (ada@example.com)");
  await expect(confirmation).toContainText("About engines");
});
