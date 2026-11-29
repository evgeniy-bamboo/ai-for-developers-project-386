import { expect, test } from "./api.ts";

test("the home page leads to the booking page", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "Call Calendar" })).toBeVisible();

  await page.getByRole("main").getByRole("link", { name: "Book a call" }).click();

  await expect(page).toHaveURL("/book");
  await expect(page.getByRole("heading", { level: 1, name: "Book a call" })).toBeVisible();
});
