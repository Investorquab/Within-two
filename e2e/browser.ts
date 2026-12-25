/** Which Chromium the tests use. GitHub's machines have Chrome already. */
export const LAUNCH = process.env.CHROMIUM
  ? { executablePath: process.env.CHROMIUM }
  : { channel: process.env.CI ? 'chrome' : undefined };
