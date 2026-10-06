import { defineConfig, devices } from "@playwright/test";

const baseUrl = "http://127.0.0.1:3002";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  workers: 2,
  retries: process.env.CI ? 2 : 0,
  use: {
    baseURL: baseUrl,
    trace: "on-first-retry",
  },
  webServer: {
    command: "E2E=1 pnpm exec next dev --port 3002",
    url: baseUrl,
    reuseExistingServer: false,
    env: {
      NEXT_PUBLIC_SUPABASE_URL: "https://faculty-evaluation.test",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "public-browser-test-key",
    },
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    {
      name: "mobile",
      use: { ...devices["iPhone 13"], browserName: "chromium" },
    },
  ],
});
