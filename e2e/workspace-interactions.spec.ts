import { expect, test, type Page, type Route } from "@playwright/test";

type Role = "admin" | "student" | "faculty";
type ApiHandler = (route: Route, path: string) => Promise<boolean>;

async function openWorkspace(
  page: Page,
  role: Role,
  handler?: ApiHandler,
  email?: string
) {
  const user = {
    id: `ui-${role}`,
    aud: "authenticated",
    role: "authenticated",
    email: email ?? `${role}@example.test`,
    app_metadata: {},
    user_metadata: {},
    created_at: "2026-01-01T00:00:00Z",
  };
  await page.addInitScript(user => {
    localStorage.setItem(
      "sb-faculty-evaluation-auth-token",
      JSON.stringify({
        user,
        access_token: `test.${btoa(JSON.stringify({ sub: user.id, exp: Math.floor(Date.now() / 1000) + 3600 }))}.signature`,
        refresh_token: "synthetic-refresh-token",
        token_type: "bearer",
        expires_in: 3600,
        expires_at: Math.floor(Date.now() / 1000) + 3600,
      })
    );
  }, user);
  await page.route("https://faculty-evaluation.test/auth/v1/**", route =>
    route.fulfill({ json: { user } })
  );
  await page.route("**/api/**", async route => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/api/auth/me") {
      await route.fulfill({
        json: {
          profile: { id: user.id, full_name: "Workspace Tester", role },
          password_change_required: false,
          google_identity: null,
        },
      });
      return;
    }
    if (handler && (await handler(route, path))) return;
    if (path === "/api/students" || path === "/api/faculty") {
      await route.fulfill({
        json: {
          data: [],
          pagination: { page: 1, pageSize: 25, total: 0, totalPages: 1 },
        },
      });
      return;
    }
    if (path === "/api/dashboard/faculty-overview") {
      await route.fulfill({
        json: {
          data: {
            activePeriod: null,
            availability: "not_released",
            responseCount: 0,
            assignedResponseCount: 0,
            overallScore: null,
            interpretation: null,
            categoryScores: [],
            criteria: [],
            comments: [],
            history: [],
          },
        },
      });
      return;
    }
    await route.fulfill({ json: { data: [] } });
  });
}

const rolePages = [
  { role: "admin", path: "/admin/students", link: "Students" },
  { role: "student", path: "/student/history", link: "My evaluations" },
  { role: "faculty", path: "/faculty/dashboard", link: "My overview" },
] as const;

for (const { role, path, link } of rolePages) {
  test(`${role}: navigation and account settings preserve keyboard focus`, async ({
    page,
  }, testInfo) => {
    const pageErrors: string[] = [];
    page.on("pageerror", error => pageErrors.push(error.message));
    await openWorkspace(page, role);
    await page.goto(path);
    const accountMenu = page.getByRole("button", { name: "Open account menu" });
    await expect(accountMenu).toBeVisible();
    if (testInfo.project.name === "mobile") {
      const menu = page.getByRole("button", { name: "Open navigation" });
      await menu.click();
      const drawer = page.getByRole("dialog", { name: "Workspace navigation" });
      await expect(drawer).toBeVisible();
      await expect(
        drawer.getByRole("link", { name: link, exact: true })
      ).toHaveAttribute("aria-current", "page");
      await page.keyboard.press("Shift+Tab");
      expect(
        await drawer.evaluate(element =>
          element.contains(document.activeElement)
        )
      ).toBe(true);
      await page.keyboard.press("Escape");
      await expect(drawer).not.toBeVisible();
      await expect(menu).toBeFocused();
      await menu.click();
      await drawer.getByRole("link", { name: link, exact: true }).click();
      await expect(drawer).not.toBeVisible();
    } else {
      await expect(
        page
          .getByRole("navigation", { name: "Workspace" })
          .getByRole("link", { name: link, exact: true })
      ).toHaveAttribute("aria-current", "page");
    }
    await accountMenu.click();
    await page.getByRole("menuitem", { name: "Account settings" }).click();
    const settings = page.getByRole("dialog", { name: "Account settings" });
    await expect(settings).toBeVisible();
    await settings.getByRole("button", { name: "Save changes" }).focus();
    await page.keyboard.press("Tab");
    expect(
      await settings.evaluate(element =>
        element.contains(document.activeElement)
      )
    ).toBe(true);
    await page.keyboard.press("Escape");
    await expect(settings).not.toBeVisible();
    await expect(accountMenu).toBeFocused();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth
      )
    ).toBe(true);
    expect(pageErrors).toEqual([]);
  });
}

for (const directory of ["students", "faculty"] as const) {
  test(`${directory}: search keeps focus while results refresh and after errors`, async ({
    page,
  }) => {
    let releaseSearch: () => void = () => {};
    const gate = new Promise<void>(resolve => {
      releaseSearch = resolve;
    });
    let fail = false;
    await openWorkspace(page, "admin", async (route, path) => {
      if (path !== `/api/${directory}`) return false;
      if (new URL(route.request().url()).searchParams.has("search")) {
        await gate;
      }
      await route.fulfill(
        fail
          ? {
              status: 503,
              json: { message: "Directory temporarily unavailable" },
            }
          : {
              json: {
                data: [],
                pagination: { page: 1, pageSize: 25, total: 0, totalPages: 1 },
              },
            }
      );
      return true;
    });
    await page.goto(`/admin/${directory}`);
    const input = page.getByPlaceholder(/Search name or/);
    await input.fill("Maria");
    await expect(input).toBeFocused();
    await expect(input).toHaveValue("Maria");
    fail = true;
    releaseSearch();
    await expect(
      page
        .getByRole("alert")
        .filter({ hasText: "Directory temporarily unavailable" })
    ).toBeVisible();
    await expect(input).toHaveValue("Maria");
    fail = false;
    await page.getByRole("button", { name: "Try again" }).click();
    await expect(
      page
        .getByRole("alert")
        .filter({ hasText: "Directory temporarily unavailable" })
    ).not.toBeVisible();
    await expect(input).toHaveValue("Maria");
  });
}

test("student: failed history has an actionable retry", async ({ page }) => {
  let fail = true;
  await openWorkspace(page, "student", async (route, path) => {
    if (path !== "/api/evaluations/mine") return false;
    await route.fulfill(
      fail
        ? { status: 503, json: { message: "History temporarily unavailable" } }
        : { json: { data: [] } }
    );
    return true;
  });
  await page.goto("/student/history");
  await expect(
    page
      .getByRole("alert")
      .filter({ hasText: "History temporarily unavailable" })
  ).toBeVisible();
  fail = false;
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(
    page.getByText("Your completed evaluations will appear here.")
  ).toBeVisible();
});

test("faculty: history tab and navigation stay in sync with browser back", async ({
  page,
}) => {
  await openWorkspace(page, "faculty");
  await page.goto("/faculty/dashboard");
  await page.getByRole("link", { name: "History", exact: true }).click();
  await expect(page).toHaveURL(/tab=history/);
  await expect(
    page.getByRole("link", { name: "History", exact: true })
  ).toHaveAttribute("aria-current", "page");
  await page.goBack();
  await expect(
    page.getByRole("link", { name: "Score summary", exact: true })
  ).toHaveAttribute("aria-current", "page");
});

test("admin: failed reporting change keeps its confirmation open for retry", async ({
  page,
}) => {
  let fail = true;
  let enabled = true;
  await openWorkspace(page, "admin", async (route, path) => {
    if (path === "/api/dashboard/admin-overview") {
      await route.fulfill({
        json: {
          data: {
            facultyCount: 0,
            studentCount: 0,
            activePeriod: null,
            expectedEvaluations: 0,
            submittedEvaluations: 0,
            completionRate: 0,
            overallAverage: null,
            departments: [],
            facultyProgress: [],
          },
        },
      });
      return true;
    }
    if (path !== "/api/admin/reporting-control") return false;
    if (route.request().method() === "PATCH") {
      if (fail) {
        await route.fulfill({
          status: 503,
          json: { message: "Could not save reporting setting" },
        });
        return true;
      }
      enabled = false;
    }
    await route.fulfill({
      json: {
        data: { reports_enabled: enabled, updated_at: "2026-10-08T00:00:00Z" },
      },
    });
    return true;
  });
  await page.goto("/admin/dashboard");
  await page
    .getByRole("button", { name: "Disable reports and exports", exact: true })
    .click();
  const dialog = page.getByRole("alertdialog");
  await dialog.getByRole("button", { name: "Confirm", exact: true }).click();
  await expect(dialog.getByRole("alert")).toContainText(
    "Could not save reporting setting"
  );
  fail = false;
  await dialog.getByRole("button", { name: "Confirm", exact: true }).click();
  await expect(dialog).not.toBeVisible();
  await expect(
    page.getByRole("button", {
      name: "Enable reports and exports",
      exact: true,
    })
  ).toBeVisible();
});

test("admin: an unavailable report period never borrows another period's score", async ({
  page,
}) => {
  await openWorkspace(page, "admin", async (route, path) => {
    if (path === "/api/reports/faculty-performance") {
      await route.fulfill({
        json: {
          availability: "available",
          reportAvailability: {
            availability: "available",
            periodState: "closed",
          },
          data: [
            {
              faculty_id: "faculty-one",
              period_id: "closed-period",
              faculty_name: "Example Faculty",
              department: "Science",
              response_count: 5,
              overall_score: 3.99,
              interpretation: "Strongly Agree",
            },
          ],
        },
      });
      return true;
    }
    if (path.endsWith("/summary")) {
      await route.fulfill({
        json: {
          data: {
            availability: "not_released",
            overallScore: null,
            criteria: [],
            comments: [],
            history: [],
          },
        },
      });
      return true;
    }
    return false;
  });
  await page.goto("/admin/reports/faculty-one?periodId=unreleased-period");
  await expect(
    page.getByText(/No released results are available/)
  ).toBeVisible();
  await expect(page.getByText("3.99", { exact: true })).not.toBeVisible();
  await page
    .getByRole("button", { name: "Back to report register", exact: true })
    .click();
  await expect(page).toHaveURL(/\/admin\/reports$/);
});

test("admin: released report charts, period selection and print work", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  const periods = [
    { id: "first", semester: "1st Semester", school_year: "2025-2026" },
    { id: "second", semester: "2nd Semester", school_year: "2025-2026" },
  ];
  await openWorkspace(page, "admin", async (route, path) => {
    if (path === "/api/evaluation-periods") {
      await route.fulfill({ json: { data: periods } });
      return true;
    }
    if (path === "/api/reports/faculty-performance") {
      await route.fulfill({
        json: {
          data: periods.map((period, index) => ({
            faculty_id: "faculty-one",
            period_id: period.id,
            faculty_name: "Example Faculty",
            department: "Science",
            response_count: 5,
            overall_score: 3 + index * 0.5,
            interpretation: "Agree",
          })),
        },
      });
      return true;
    }
    if (path.endsWith("/summary")) {
      const selected = new URL(route.request().url()).searchParams.get(
        "periodId"
      );
      await route.fulfill({
        json: {
          data: {
            overallScore: selected === "second" ? 3.5 : 3,
            interpretation: "Agree",
            comments: [`Feedback for ${selected}`],
            criteria: [
              {
                id: "clarity",
                description: "Explains clearly",
                category: "Academic",
                score: 3.5,
              },
            ],
            responseDistribution: [{ rating: 3, count: 5 }],
            criterionDistribution: [
              { criterionId: "clarity", rating: 3, count: 5 },
            ],
            criterionHistory: periods.map((period, index) => ({
              criterionId: "clarity",
              description: "Explains clearly",
              periodId: period.id,
              score: 3 + index * 0.5,
            })),
          },
        },
      });
      return true;
    }
    return false;
  });
  await page.goto("/admin/reports/faculty-one?periodId=first");
  await expect(
    page.getByRole("heading", { name: "Example Faculty", exact: true })
  ).toBeVisible();
  for (const [group, views] of [
    [
      "Dimension profile chart view",
      ["Overview", "Compare", "Trends", "Responses"],
    ],
    [
      "Criterion signal chart view",
      ["Ranked", "Categories", "Distribution", "History"],
    ],
  ] as const) {
    for (const view of views) {
      const button = page
        .getByRole("group", { name: group })
        .getByRole("button", { name: view, exact: true });
      await button.click();
      await expect(button).toHaveAttribute("aria-pressed", "true");
    }
  }
  await page
    .getByRole("combobox", { name: "Report period", exact: true })
    .selectOption("second");
  await expect(
    page.getByText("Feedback for second", { exact: true })
  ).toBeVisible();
  let printed = false;
  await page.exposeFunction("recordPrint", () => {
    printed = true;
  });
  await page.evaluate(() => {
    window.print = () => {
      void (
        window as unknown as { recordPrint: () => Promise<void> }
      ).recordPrint();
    };
  });
  await page
    .getByRole("button", { name: "Print / save PDF", exact: true })
    .click();
  await expect.poll(() => printed).toBe(true);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth
    )
  ).toBe(true);
  expect(errors).toEqual([]);
});

test("admin: administrator accounts have separate search, status filters and pagination", async ({
  page,
}, testInfo) => {
  const administratorAccounts = Array.from({ length: 12 }, (_, index) => ({
    id: `admin-${index}`,
    full_name: `Administrator ${String(index + 1).padStart(2, "0")}`,
    role: "admin",
    archived_at: index === 10 ? "2026-01-01T00:00:00Z" : null,
    email: `admin${index + 1}@example.test`,
    google_linked_email: null,
    last_sign_in_at: "2026-01-01T00:00:00Z",
    password_change_required: false,
    access_state: index === 10 ? "archived" : "active",
  }));
  await openWorkspace(page, "admin", async (route, path) => {
    if (path === "/api/admin/accounts") {
      await route.fulfill({
        json: {
          data: [
            ...administratorAccounts,
            {
              ...administratorAccounts[0],
              id: "student-1",
              full_name: "Student account",
              role: "student",
            },
          ],
        },
      });
      return true;
    }
    return false;
  });
  await page.goto("/admin/accounts");
  await expect(
    page.getByRole("heading", { name: "Administrator accounts" })
  ).toBeVisible();
  await expect(
    page.getByText("Administrator 01", { exact: true })
  ).toBeVisible();
  await expect(
    page.getByText("Student account", { exact: true })
  ).not.toBeVisible();
  await page.screenshot({
    path: testInfo.outputPath("administrator-accounts-light.png"),
    fullPage: true,
  });
  await page.getByRole("button", { name: "Switch to dark mode" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.screenshot({
    path: testInfo.outputPath("administrator-accounts-dark.png"),
    fullPage: true,
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth
    )
  ).toBe(true);
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(
    page.getByText("Administrator 11", { exact: true })
  ).toBeVisible();
  await page.getByLabel("Search accounts").fill("admin12@");
  await expect(
    page.getByText("Administrator 12", { exact: true })
  ).toBeVisible();
  await expect(
    page.getByText(/Showing 1–1 of 1 administrator accounts/)
  ).toBeVisible();
  await page
    .getByRole("combobox", { name: "Account status" })
    .selectOption("archived");
  await expect(
    page.getByText("No administrator accounts match these filters.")
  ).toBeVisible();
  await page.getByLabel("Search accounts").fill("");
  await expect(
    page.getByText("Administrator 11", { exact: true })
  ).toBeVisible();
});

test("admin: student and faculty account actions match the account type", async ({
  page,
}) => {
  await openWorkspace(page, "admin", async (route, path) => {
    if (path !== "/api/students" && path !== "/api/faculty") return false;
    const student = path.endsWith("/students");
    const profile = (
      name: string,
      roster_managed: boolean,
      activation_pending: boolean
    ) => ({
      full_name: name,
      archived_at: null,
      roster_managed,
      activation_pending,
    });
    const data = student
      ? [
          {
            id: "legacy",
            student_number: "2024-0001",
            course: "Science",
            year_level: 1,
            profile: profile("Legacy Student", false, false),
          },
          {
            id: "pending",
            student_number: "2024-0002",
            course: "Science",
            year_level: 1,
            profile: profile("New Student", true, true),
          },
          {
            id: "active",
            student_number: "2024-0003",
            course: "Science",
            year_level: 1,
            profile: profile("Active Student", true, false),
          },
        ]
      : [
          {
            id: "legacy-faculty",
            employee_number: "F-1",
            department: "Science",
            position: "Instructor",
            programs: [],
            profile: profile("Legacy Faculty", false, false),
          },
          {
            id: "new-faculty",
            employee_number: "F-2",
            department: "",
            position: "",
            programs: [],
            profile: profile("New Faculty", true, true),
          },
        ];
    await route.fulfill({
      json: {
        data,
        pagination: {
          page: 1,
          pageSize: 25,
          total: data.length,
          totalPages: 1,
        },
      },
    });
    return true;
  });
  await page.goto("/admin/students");
  const legacy = page.getByRole("row").filter({ hasText: "Legacy Student" });
  await legacy.getByRole("button", { name: "More account actions" }).click();
  await expect(
    page.getByRole("menuitem", { name: "Reset password" })
  ).toBeVisible();
  await expect(
    page.getByRole("menuitem", { name: "Change email" })
  ).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(
    page
      .getByRole("row")
      .filter({ hasText: "New Student" })
      .getByText("First sign-in pending")
  ).toBeVisible();
  await expect(
    page
      .getByRole("row")
      .filter({ hasText: "Active Student" })
      .getByRole("button", { name: "Issue recovery code" })
  ).toBeVisible();
  await page.goto("/admin/faculty");
  await expect(
    page
      .getByRole("row")
      .filter({ hasText: "New Faculty" })
      .getByRole("button", { name: "Issue setup code" })
  ).toBeVisible();
  await expect(
    page
      .getByRole("row")
      .filter({ hasText: "Legacy Faculty" })
      .getByRole("button", { name: /Issue .* code/ })
  ).toHaveCount(0);
  await page
    .getByRole("row")
    .filter({ hasText: "Legacy Faculty" })
    .getByRole("button", { name: "More account actions" })
    .click();
  await expect(
    page.getByRole("menuitem", { name: "Change email" })
  ).toHaveCount(0);
});

test("account settings show email only for email-based accounts", async ({
  page,
}) => {
  await openWorkspace(page, "student", undefined, "u-example@accounts.invalid");
  await page.goto("/student/history");
  await page.getByRole("button", { name: "Open account menu" }).click();
  await page.getByRole("menuitem", { name: "Account settings" }).click();
  const settings = page.getByRole("dialog", { name: "Account settings" });
  await expect(
    settings.getByText("Email address", { exact: true })
  ).toHaveCount(0);
  await expect(settings.getByText("Workspace role")).toBeVisible();
  await expect(settings.getByText("Google", { exact: true })).toBeVisible();
});
