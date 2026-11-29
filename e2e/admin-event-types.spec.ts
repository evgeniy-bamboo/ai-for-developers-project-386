import { expect, test } from "./api.ts";

// Scenario 2: the Admin creates an Event type in the UI, and Guests can pick it on /book.
test("an Event type the Admin adds is offered on the booking page", async ({ page }) => {
  const title = `Pairing session ${Date.now()}`;
  await page.goto("/admin");
  const eventTypes = page.getByRole("region", { name: "Event types" });

  await eventTypes.getByRole("button", { name: "Add event type" }).click();
  await eventTypes.getByLabel("Title").fill(title);
  await eventTypes.getByLabel("Description").fill("Write code together.");
  await eventTypes.getByLabel("Duration").click();
  await page.getByRole("option", { name: "45 min", exact: true }).click();
  await eventTypes.getByRole("button", { name: "Add", exact: true }).click();

  const card = eventTypes.getByRole("article", { name: title });
  await expect(card).toContainText("45 min");
  await expect(card).toContainText("Write code together.");
  await expect(eventTypes.getByRole("button", { name: "Add event type" })).toBeEnabled();

  await page.goto("/book");
  const option = page.getByRole("radio", { name: new RegExp(title) });
  await expect(option).toBeVisible();
  await expect(page.locator("label", { has: option })).toContainText("45 min");
});
