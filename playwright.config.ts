import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  globalSetup: './e2e/setup.ts',
  fullyParallel: true,
  workers: 3,
  forbidOnly: !!process.env.CI,
  reporter: 'list',
  // GitHub's Windows machine takes two minutes for all of them on a good day, and five on a bad one. Now and
  // then it stands still for half a minute, with every window on it. Some screens are gone by then, so there
  // a test that failed gets one more go.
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
