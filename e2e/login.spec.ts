import { expect, test } from "@playwright/test";

test("shows the sign-in workflow on desktop", async ({ page }) => {
  await page.goto("/");

  await expect(
    page.getByRole("heading", { name: /enter your workspace/i })
  ).toBeVisible();
  await expect(page.getByRole("button", { name: /sign in/i })).toBeVisible();
});

test("keeps sign-in actionable on a phone viewport", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByRole("button", { name: /sign in/i })).toBeVisible();
});
