import { fileURLToPath } from "node:url";
import { defineConfig, devices } from "@playwright/test";

// README → Testing → Browser e2e.
const port = 4100;
const baseURL = `http://localhost:${port}`;

export default defineConfig({
  testMatch: "*.spec.ts",
  // One server holds the state of every scenario.
  workers: 1,
  fullyParallel: false,
  retries: 0,
  forbidOnly: Boolean(process.env.CI),
  reporter: "list",
  // CI uploads this folder when a test fails.
  outputDir: "test-results",
  use: {
    baseURL,
    // Local times then equal Working-hours times.
    timezoneId: "UTC",
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    // The built SPA through the real backend, on the real clock.
    command: "node backend/src/server.ts",
    cwd: fileURLToPath(new URL("..", import.meta.url)),
    env: { PORT: String(port), ADMIN_TZ: "UTC", STATIC_DIR: "frontend/dist" },
    url: `${baseURL}/api/health`,
    reuseExistingServer: false,
  },
});
