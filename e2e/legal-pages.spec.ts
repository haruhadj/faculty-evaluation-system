import { expect, test } from "@playwright/test";

test("shows project-information links in the global footer", async ({
  page,
}) => {
  await page.goto("/login");

  await expect(
    page.getByRole("link", { name: "Academic Project Disclaimer" })
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Privacy Notice" })
  ).toBeVisible();
});

test("renders the public disclaimer and privacy notice", async ({ page }) => {
  await page.goto("/disclaimer");
  await expect(
    page.getByRole("heading", { name: "Academic Project Disclaimer" })
  ).toBeVisible();

  const headers = (await page.request.get("/")).headers();
  expect(headers["x-content-type-options"]).toBe("nosniff");
  expect(headers["x-frame-options"]).toBe("DENY");
  expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");

  await page.goto("/privacy");
  await expect(
    page.getByRole("heading", { name: "Privacy Notice" })
  ).toBeVisible();
});
