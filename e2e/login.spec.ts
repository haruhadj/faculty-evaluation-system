import { expect, test } from "@playwright/test";

test("shows the sign-in workflow on desktop", async ({ page }) => {
  await page.goto("/");

  await expect(
    page.getByRole("heading", { name: /sign in to your workspace/i })
  ).toBeVisible();
  await expect(page.getByRole("button", { name: /sign in/i })).toBeVisible();
});

test("keeps sign-in actionable on a phone viewport", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByLabel("Email address")).toBeInViewport();
  await expect(
    page.getByRole("button", { name: /^sign in$/i })
  ).toBeInViewport();
  await expect(
    page.getByRole("button", { name: /switch to .* mode/i })
  ).toBeVisible();
  await expect(
    page.locator(".login-nav").getByRole("link", { name: /documentation/i })
  ).toBeVisible();
});

test("lets users reveal and hide the sign-in password", async ({ page }) => {
  await page.goto("/");

  const password = page.getByRole("textbox", { name: "Password" });
  await password.fill("example-password");
  await expect(password).toHaveAttribute("type", "password");

  await page.getByRole("button", { name: "Show password" }).click();
  await expect(password).toHaveAttribute("type", "text");
  await expect(password).toHaveValue("example-password");

  await page.getByRole("button", { name: "Hide password" }).click();
  await expect(password).toHaveAttribute("type", "password");
});

test("activation confirms the roster record before setting a password and returns to sign-in", async ({
  page,
}) => {
  const submitted: Record<string, string>[] = [];
  await page.route("**/api/auth/activate", async route => {
    submitted.push(route.request().postDataJSON());
    await route.fulfill({
      json: { name: "Pilot Student", course: "Computer Science", year: 2 },
    });
  });
  await page.goto("/login");
  await page
    .getByRole("link", { name: "Faculty setup or account recovery" })
    .click();
  await page.getByLabel("Roster ID").fill("S-100");
  await page.getByLabel("Private setup code").fill("test-code");
  await page.getByRole("button", { name: "Check setup code" }).click();
  await expect(page.getByText("Pilot Student")).toBeVisible();
  await page.getByLabel("Choose a password").fill("unique-test-password");
  await page.getByRole("button", { name: "Confirm and set password" }).click();
  await expect(page).toHaveURL(/\/login$/);
  expect(submitted).toEqual([
    { id: "S-100", code: "test-code" },
    { id: "S-100", code: "test-code", password: "unique-test-password" },
  ]);
});

test("sign-in feedback keeps the form controls in place", async ({ page }) => {
  await page.route("**/api/auth/id-login", route =>
    route.fulfill({
      status: 403,
      json: {
        message:
          "This account is not configured for the Faculty Evaluation System. Ask an administrator for access.",
      },
    })
  );
  await page.goto("/login");
  const identifier = page.getByLabel("Email address or roster ID");
  const password = page.getByRole("textbox", { name: "Password" });
  const submit = page.getByRole("button", { name: "Sign in", exact: true });
  await identifier.fill("2026-1000");
  await password.fill("incorrect-password");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.waitForTimeout(300);
  const before = await Promise.all([
    identifier.boundingBox(),
    password.boundingBox(),
    submit.boundingBox(),
  ]);
  await submit.click();
  await expect(page.locator("#sign-in-form").getByRole("alert")).toContainText(
    "This account is not configured"
  );
  const after = await Promise.all([
    identifier.boundingBox(),
    password.boundingBox(),
    submit.boundingBox(),
  ]);
  for (let i = 0; i < before.length; i++) {
    expect(Math.abs(after[i]!.x - before[i]!.x)).toBeLessThan(1);
    expect(Math.abs(after[i]!.y - before[i]!.y)).toBeLessThan(1);
    expect(Math.abs(after[i]!.width - before[i]!.width)).toBeLessThan(1);
  }
});
