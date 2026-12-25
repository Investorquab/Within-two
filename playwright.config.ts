import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  globalSetup: './e2e/setup.ts',
  fullyParallel: true,
  // Three windows at once are too many for GitHub's machines.
  workers: process.env.CI ? 2 : 3,
  forbidOnly: !!process.env.CI,
  reporter: 'list',
  // Now and then GitHub's Windows machine stands still for half a minute, with every window on it. Some
  // screens are gone by then, so there a test that failed gets one more go.
  timeout: 240_000,
  expect: { timeout: 60_000 },
  retries: process.env.CI ? 1 : 0,
  use: { trace: 'off' },
  projects: [
    { name: 'app', testIgnore: 'web.spec.ts' },
    {
      name: 'web',
      testMatch: 'web.spec.ts',
      use: process.env.CHROMIUM
        ? { launchOptions: { executablePath: process.env.CHROMIUM } }
        : // GitHub's machines have Chrome already.
          { channel: process.env.CI ? 'chrome' : undefined },
    },
  ],
});
