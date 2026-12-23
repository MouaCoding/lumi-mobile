import { defineConfig } from "@playwright/test";

const PORT = Number(process.env.E2E_PORT || 54399);
const baseURL = `http://127.0.0.1:${PORT}`;

/**
 * Browser end-to-end tests: the exported web app against a local stand-in for
 * Supabase (e2e/stand-in.mjs). Nothing here reaches a real backend.
 *
 *   npm run e2e:web         build, then test
 *   npx playwright test     test the last build again
 */
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  workers: 3,
  timeout: 25_000,
  globalTimeout: 4 * 60_000, // a hang fails instead of running forever
  expect: { timeout: 8_000 },
  forbidOnly: !!process.env.CI,
  reporter: [["list"]],
  use: {
    baseURL,
    // Uses Playwright's own browser (`npx playwright install chromium`). Set
    // E2E_CHANNEL=chrome to use an installed Chrome instead.
    channel: process.env.E2E_CHANNEL || undefined,
    // Everything is on this machine, so skip looking for a network proxy: on a
    // company network that lookup can stall the first page load.
    launchOptions: { args: ["--no-proxy-server"] },
    actionTimeout: 8_000,
    navigationTimeout: 15_000,
    viewport: { width: 390, height: 844 },
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  webServer: {
    command: "node e2e/stand-in.mjs",
    url: `${baseURL}/__test/health`,
    reuseExistingServer: false,
    stdout: "ignore",
    stderr: "pipe",
  },
});
