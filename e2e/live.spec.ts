import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { expect, type Locator, type Page, test } from '@playwright/test';
import { button, type Opened, open, sitDown, title } from './open.ts';
import { film } from './person/film.ts';

// Live sessions in the whole app, with the real SDK and Presage's own servers. A computer draws the person in
// front of the camera, so nobody is measured and the right count is known. They use up Presage credits, so
// they only run with a key:
//
//   PRESAGE_KEY=... npx playwright test live.spec --project app --workers 1
//
// On GitHub they're started by hand, in .github/workflows/live.yml.
const { PRESAGE_KEY: key = '', GITHUB_STEP_SUMMARY: summary } = process.env;
test.skip(!key, 'It needs a Presage key');
test.describe.configure({ timeout: 8 * 60_000, retries: 0 });

/** Seconds at sixteen breaths a minute, before it's fourteen. */
const CHANGE = 180;
const PERSON = path.join(os.tmpdir(), 'within-two-person.mjpeg');

let app: Opened;
test.beforeAll(async () => {
  test.setTimeout(5 * 60_000);
  await film(PERSON, [
    { perMinute: 16, seconds: CHANGE },
    { perMinute: 14, seconds: CHANGE },
  ]);
});
test.afterEach(async () => app?.close());
test.afterAll(() => fs.rmSync(PERSON, { force: true }));

test('two minutes with somebody: sixteen breaths, then fourteen', async () => {
  const { page, since } = await meet('someone');
  await button(page, 'Fingers in place').click();
  await answer(page, 17);
  await title(page, 'Now say it');
  // Presage's rate looks back over 30 seconds, and all of them have to be from the second part.
  await page.waitForTimeout(Math.max(0, CHANGE + 40 - since()) * 1000);
  await button(page, 'Start the second minute').click();
  await answer(page, 18);
  await compare(page, [16, 14], ['First minute', 'Second minute']);
});

test('a minute on your own, with the chest drawn live', async () => {
  const { page } = await meet('yourself');
  await expect(page.locator('.dial-wave')).toBeVisible();
  await page.waitForTimeout(12_000);
  await page.screenshot({ path: test.info().outputPath('live.png') });
  await button(page, 'Start the minute').click();
  await answer(page, 16);
  await compare(page, [16], ['On your own']);
});

test('a busy computer loses pictures, but the app never stands still', async () => {
  const { page } = await meet('yourself');
  for (const times of [1, 2, 4, 8]) {
    const others = Array.from({ length: times * os.cpus().length }, () =>
      spawn('sh', ['-c', 'while :; do :; done']),
    );
    await page.waitForTimeout(4000);
    for (const other of others) other.kill('SIGKILL');
    await page.waitForTimeout(3000);
    const answer = page.evaluate(() => window.withinTwo.hasKey());
    const late = new Promise((done) => setTimeout(done, 6000, 'It stands still'));
    expect(await Promise.race([answer, late])).toBe(true);
  }
  // The SDK may have had enough of it. Then the camera is off, and the screen says why.
  await wait(page, page.getByRole('heading', { name: /^(Ready when you are|The camera is too slow)$/ }), 60);
});

/** Opens the app with the test person in front of its camera, and waits for a clear signal. */
async function meet(kind: 'someone' | 'yourself') {
  app = await open({
    demo: false,
    switches: ['--use-fake-device-for-media-stream', `--use-file-for-fake-video-capture=${PERSON}`],
  });
  const { page } = app;
  await page.evaluate((key) => window.withinTwo.saveKey(key), key);
  await page.reload();
  await sitDown(page, kind);
  await page.locator('video').waitFor();
  const began = Date.now();
  // With somebody else, the picture makes way for a plain watch.
  const clear = kind === 'someone' ? 'Fingers on the wrist' : 'Ready when you are';
  await wait(page, page.getByRole('heading', { name: clear }), 85);
  return { page, since: () => (Date.now() - began) / 1000 };
}

/** Waits for the end of the minute, and types in what the learner would have counted. */
async function answer(page: Page, count: number) {
  await wait(page, page.getByLabel('Your count'), 75);
  await page.getByLabel('Your count').fill(String(count));
  await page.keyboard.press('Enter');
}

/** Waits for something to come up. If it doesn't, the error says what the screen said instead. */
async function wait(page: Page, there: Locator, seconds: number) {
  await there.waitFor({ timeout: seconds * 1000 }).catch(async () => {
    const says = await page.innerText('main', { timeout: 5000 });
    throw new Error(`Nothing after ${seconds} seconds. The screen says: ${says.replace(/\s+/g, ' ')}`);
  });
}

/** Looks at the result and at each minute again, and holds it against the breaths in the film. */
async function compare(page: Page, set: number[], names: string[]) {
  const back = button(page, 'Watch it back');
  await expect(back).toBeEnabled();
  await page.screenshot({ path: test.info().outputPath('result.png') });
  const counted = await page.locator('[data-count]').allInnerTexts();
  await back.click();
  await button(page, 'Twice as fast').click();
  const rows: string[][] = [];
  for (const [i, name] of names.entries()) {
    if (i) await button(page, 'Told first').click();
    await expect(button(page, 'Pause')).toBeVisible();
    await expect(button(page, 'Play again')).toBeVisible({ timeout: 60_000 });
    await page.screenshot({ path: test.info().outputPath(`minute-${i + 1}.png`) });
    const [, rate = 'not sure'] = /own rate was ([\d.]+)/.exec(await page.innerText('main')) ?? [];
    rows.push([name, String(set[i]), counted[i] ?? 'no answer', rate]);
  }
  report(rows);
  expect(counted).toEqual(set.map(String));
}

/** Prints a table, on GitHub also at the top of the run's page. */
function report(rows: string[][]) {
  const head = ['Minute', 'Breaths drawn', "The app's count", "Presage's own rate"];
  const table = [head, head.map(() => '---'), ...rows].map((row) => `| ${row.join(' | ')} |`).join('\n');
  console.log(table);
  if (summary) fs.appendFileSync(summary, `${table}\n\n`);
}
