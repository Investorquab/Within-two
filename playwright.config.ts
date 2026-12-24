import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  globalSetup: './e2e/setup.ts',
  fullyParallel: true,
  workers: 3,
  forbidOnly: !!process.env.CI,
  reporter: 'list',
  // GitHub's Windows machine takes one minute for all of them on a good day, and three on a bad one. Now and
  // then it stands still for twenty seconds, with every window on it.
  timeout: 240_000,
  expect: { timeout: 60_000 },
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
