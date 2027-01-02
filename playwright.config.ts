import { defineConfig, devices } from "@playwright/test";

// Ports of their own, so a dev server that happens to be running is never the thing under test.
const site = (example: string, port: number) => ({
  command: `pnpm --filter ${example} exec astro preview --port ${port}`,
  url: `http://localhost:${port}`,
  reuseExistingServer: false,
});

/** Runs against the built example sites. Build the packages and the examples first. */
export default defineConfig({
  testDir: "e2e",
  forbidOnly: !!process.env["CI"],
  reporter: process.env["CI"] ? [["github"], ["html", { open: "never" }]] : "list",
  use: { ...devices["Desktop Chrome"], colorScheme: "light", trace: "retain-on-failure" },
  projects: [
    { name: "basic-usage", testMatch: "basic-usage/*.spec.ts", use: { baseURL: "http://localhost:4401" } },
    { name: "theming-showcase", testMatch: "theming-showcase/*.spec.ts", use: { baseURL: "http://localhost:4402" } },
    {
      name: "starlight-tailwind",
      testMatch: "starlight-tailwind/*.spec.ts",
      use: { baseURL: "http://localhost:4403" },
    },
  ],
  webServer: [
    site("basic-usage-example", 4401),
    site("theming-showcase-example", 4402),
    site("starlight-tailwind-example", 4403),
  ],
});
