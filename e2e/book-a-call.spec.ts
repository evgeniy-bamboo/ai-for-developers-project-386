import { expect, test } from "./api.ts";
import { scenarioDate } from "./dates.ts";

/** `Tuesday, June 2` for a `YYYY-MM-DD` date: the browser runs in UTC and en-US. */
function longDate(date: string): string {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });
}

// Scenario 1: a Guest books a seeded Event type from the home page; the Admin sees the Booking.
test("a call booked from the home page shows up on the admin page", async ({ page }) => {
  const date = scenarioDate(1);
  const name = `Ada Lovelace ${Date.now()}`;

  await page.goto("/");
  await page.getByRole("main").getByRole("link", { name: "Book a call" }).click();
  // The section collapses once picked, so click rather than check.
  await page.getByRole("radio", { name: /Intro call/ }).click();

  const dateTime = page.getByRole("region", { name: "Date and time" });
  // The calendar opens on the first month with free Slots; the date may be in the next one.
  const [year, month, day] = date.split("-").map(Number);
  const monthName = new Date(Date.UTC(year ?? 0, (month ?? 1) - 1)).toLocaleString("en-US", {
    month: "long",
    timeZone: "UTC",
  });
  // Labelled like `Tuesday, December 1st, 2026`.
  const dayButton = dateTime.getByRole("button", {
    name: new RegExp(`${monthName} ${day}[a-z]{2}, ${year}`),
  });
  await expect(dateTime.getByRole("grid")).toBeVisible();
  if (!(await dayButton.isVisible())) {
    await dateTime.getByRole("button", { name: /next month/i }).click();
  }
  await dayButton.click();
  await dateTime.getByRole("button", { name: /^10:00\b/ }).click();

  const details = page.getByRole("region", { name: "Your details" });
  await details.getByLabel("Email").fill("ada@example.com");
  await details.getByLabel("Name").fill(name);
  await details.getByLabel("Notes").fill("About engines");
  await details.getByRole("button", { name: /^Book / }).click();

  const main = page.getByRole("main");
  await expect(main.getByRole("heading", { name: "You are booked" })).toBeVisible();
  await expect(main).toContainText("Intro call · 15 min");
  await expect(main).toContainText(`${name} (ada@example.com)`);

  await page.getByRole("contentinfo").getByRole("link", { name: "Admin" }).click();

  const bookings = page.getByRole("region", { name: "Upcoming bookings" });
  const booking = bookings.getByRole("listitem").filter({ hasText: name });
  await expect(booking).toContainText("Intro call");
  await expect(booking).toContainText("15 min");
  await expect(booking).toContainText(`${name} · ada@example.com`);
  await expect(booking).toContainText("About engines");
  await expect(booking).toContainText(/10:00.*10:15/);
  await expect(
    bookings.getByRole("heading", { level: 3 }).filter({ hasText: longDate(date) }),
  ).toBeVisible();
});
