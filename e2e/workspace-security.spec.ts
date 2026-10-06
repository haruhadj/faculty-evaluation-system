import { expect, test, type Page } from "@playwright/test";

function session(userId: string) {
  return {
    access_token: `test.${Buffer.from(JSON.stringify({ sub: userId, exp: Math.floor(Date.now() / 1000) + 3600 })).toString("base64url")}.signature`,
    refresh_token: "browser-test-refresh-token",
    token_type: "bearer",
    expires_in: 3600,
    expires_at: Math.floor(Date.now() / 1000) + 3600,
    user: {
      id: userId,
      aud: "authenticated",
      role: "authenticated",
      email: `${userId}@example.test`,
      app_metadata: {},
      user_metadata: {},
      created_at: "2026-01-01T00:00:00Z",
    },
  };
}

async function restoreSession(page: Page) {
  await page.addInitScript(value => {
    if (!sessionStorage.getItem("test-session-seeded")) {
      localStorage.setItem(
        "sb-faculty-evaluation-auth-token",
        JSON.stringify(value)
      );
      sessionStorage.setItem("test-session-seeded", "true");
    }
  }, session("first"));
}

const overview = (score: number) => ({
  data: {
    activePeriod: {
      id: "closed",
      semester: "First semester",
      school_year: "2026-2027",
    },
    availability: "available",
    responseCount: 3,
    assignedResponseCount: 3,
    overallScore: score,
    interpretation: "Agree",
    categoryScores: [{ name: "Academic performance", score }],
    criteria: [
      {
        id: "criterion",
        description: "Explains concepts clearly",
        category: "Academic performance",
        score,
      },
    ],
    comments: ["Clear explanations and helpful examples."],
    history: [],
  },
});

test("clears confidential report caches when another faculty member signs in", async ({
  page,
}, testInfo) => {
  await restoreSession(page);
  let currentUser = "first";
  let releaseSecondReport: () => void = () => undefined;
  const secondReportGate = new Promise<void>(resolve => {
    releaseSecondReport = resolve;
  });
  await page.route(
    "https://faculty-evaluation.test/auth/v1/**",
    async route => {
      if (route.request().url().includes("/token")) {
        currentUser = "second";
        await route.fulfill({ json: session("second") });
      } else {
        await route.fulfill({ status: 204 });
      }
    }
  );
  await page.route("**/api/**", async route => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith("/auth/me")) {
      await route.fulfill({
        json: {
          profile: {
            id: currentUser,
            full_name: `${currentUser} Faculty`,
            role: "faculty",
          },
          password_change_required: false,
          google_identity: null,
        },
      });
    } else if (path.endsWith("/dashboard/faculty-overview")) {
      if (currentUser === "second") await secondReportGate;
      await route.fulfill({
        json: overview(currentUser === "first" ? 3.71 : 2.61),
      });
    } else {
      await route.fulfill({ json: { data: [] } });
    }
  });

  await page.goto("/faculty/dashboard");
  await expect(page.getByText("3.71", { exact: true }).first()).toBeVisible();
  await expect(
    page.getByText("Clear explanations and helpful examples.")
  ).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({
    path: testInfo.outputPath("faculty-light.png"),
    fullPage: true,
    animations: "disabled",
  });
  await page.getByRole("button", { name: "Switch to dark mode" }).click();
  await page.screenshot({
    path: testInfo.outputPath("faculty-dark.png"),
    fullPage: true,
    animations: "disabled",
  });
  await page.getByRole("button", { name: "Open account menu" }).click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  await expect(page.getByLabel("Email address")).toBeVisible();
  await page.getByLabel("Email address").fill("second@example.test");
  await page
    .getByRole("textbox", { name: "Password", exact: true })
    .fill("A-test-password-123!");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Open account menu" })
  ).toBeVisible();
  await expect(page.getByText("3.71", { exact: true })).toHaveCount(0);
  releaseSecondReport();
  await expect(page.getByText("2.61", { exact: true }).first()).toBeVisible();
});

test("offers recovery when the profile API fails instead of an endless loading screen", async ({
  page,
}) => {
  await restoreSession(page);
  let failed = true;
  await page.route("**/api/**", async route => {
    if (route.request().url().endsWith("/auth/me")) {
      await route.fulfill(
        failed
          ? {
              status: 503,
              json: { message: "The service is temporarily unavailable" },
            }
          : {
              json: {
                profile: {
                  id: "first",
                  full_name: "First Faculty",
                  role: "faculty",
                },
                password_change_required: false,
              },
            }
      );
    } else if (route.request().url().endsWith("/dashboard/faculty-overview")) {
      await route.fulfill({ json: overview(3.71) });
    } else {
      await route.fulfill({ json: { data: [] } });
    }
  });
  await page.goto("/faculty/dashboard");
  await expect(
    page.getByRole("heading", { name: "Your workspace could not be loaded" })
  ).toBeVisible();
  failed = false;
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByText("3.71", { exact: true }).first()).toBeVisible();
});

test("submits a reviewed student evaluation and preserves responses after a network failure", async ({
  page,
}, testInfo) => {
  await restoreSession(page);
  const facultyId = "00000000-0000-4000-8000-000000000010";
  const periodId = "00000000-0000-4000-8000-000000000011";
  const questionId = "00000000-0000-4000-8000-000000000012";
  let attempts = 0;
  await page.route("**/api/**", async route => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith("/auth/me")) {
      await route.fulfill({
        json: {
          profile: { id: "first", role: "student", full_name: "Test Student" },
          password_change_required: false,
        },
      });
    } else if (path.endsWith("/evaluations/pending")) {
      await route.fulfill({
        json: {
          data:
            attempts >= 2
              ? []
              : [
                  {
                    faculty_id: facultyId,
                    faculty: {
                      id: facultyId,
                      department: "Science",
                      position: "Instructor",
                      profile: { full_name: "Test Faculty" },
                    },
                    period: {
                      id: periodId,
                      semester: "First",
                      school_year: "2026-2027",
                      due_at: null,
                      opened_at: "2026-01-01T00:00:00Z",
                    },
                  },
                ],
        },
      });
    } else if (path.endsWith("/criteria")) {
      await route.fulfill({
        json: {
          data: [
            {
              id: "category",
              name: "Academic performance",
              order_index: 1,
              criteria: [
                {
                  id: questionId,
                  description: "Explains concepts clearly",
                  weight: 3,
                  is_active: true,
                },
              ],
            },
          ],
        },
      });
    } else if (
      path.endsWith("/evaluations") &&
      route.request().method() === "POST"
    ) {
      expect(route.request().postDataJSON()).toEqual({
        facultyId,
        periodId,
        scores: [{ criteriaId: questionId, rating: 4 }],
        overallComment: "Helpful examples.",
      });
      attempts += 1;
      await route.fulfill(
        attempts === 1
          ? { status: 503, json: { message: "Please retry your submission" } }
          : { status: 201, json: { data: "submitted" } }
      );
    } else {
      await route.fulfill({ json: { data: [] } });
    }
  });
  await page.goto(`/student/evaluate/${facultyId}`);
  await expect(
    page.getByRole("button", { name: "Review responses" })
  ).toBeDisabled();
  const category = page.getByRole("button", {
    name: /Academic performance.*answered/,
  });
  await category.click();
  await expect(
    page.getByRole("button", { name: "4 Strongly Agree", exact: true })
  ).toHaveCount(0);
  await category.click();
  await page
    .getByRole("button", { name: "4 Strongly Agree", exact: true })
    .click();
  await page.getByLabel("Anything else to share?").fill("Helpful examples.");
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({
    path: testInfo.outputPath("student-evaluation.png"),
    fullPage: true,
    animations: "disabled",
  });
  await page.getByRole("button", { name: "Review responses" }).click();
  await page
    .getByRole("button", { name: "Submit evaluation", exact: true })
    .click();
  await expect(
    page.getByRole("alert").filter({ hasText: "Please retry your submission" })
  ).toContainText("Please retry your submission");
  await expect(
    page.getByText("Helpful examples.", { exact: true })
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Submit evaluation", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Evaluation submitted" })
  ).toBeVisible();
  expect(attempts).toBe(2);
});
