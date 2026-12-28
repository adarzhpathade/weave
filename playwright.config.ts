import { defineConfig, devices } from "@playwright/test";
import { assertSafeE2eTarget } from "./e2e/helpers";

const PORT = 3000;
const envBaseUrl = process.env.E2E_BASE_URL?.trim();
const baseURL = envBaseUrl ? assertSafeE2eTarget(envBaseUrl) : `http://localhost:${PORT}`;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: "list",
  use: {
    baseURL,
    trace: "on-first-retry",
  },
  // Primary viewports from docs/testing.md: mobile 390×844, desktop 1440×900.
  projects: [
    {
      name: "mobile",
      use: { ...devices["Pixel 7"], viewport: { width: 390, height: 844 } },
    },
    {
      name: "desktop",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } },
    },
  ],
  webServer: envBaseUrl
    ? undefined
    : {
        command: "npm run dev",
        url: `http://localhost:${PORT}`,
        reuseExistingServer: !process.env.CI,
        timeout: 120_000,
      },
});
