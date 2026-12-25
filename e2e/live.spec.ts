import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { expect, type Locator, type Page, test } from '@playwright/test';
import { button, type Opened, open, sitDown, title } from './open.ts';
import { FPS, film } from './person/film.ts';

// Live sessions in the whole app, with the real SDK and Presage's own servers. A computer draws the person in
// front of the camera, so nobody is measured and the right count is known. They use up Presage credits, so
// they only run with a key:
//
//   PRESAGE_KEY=... npx playwright test live.spec --project app --workers 1
//
// On GitHub they're started by hand, in .github/workflows/live.yml.
const { PRESAGE_KEY: key = '', GITHUB_STEP_SUMMARY: summary } = process.env;
test.skip(!key, 'It needs a Presage key');
// GitHub's Windows machine is sometimes too slow to measure on. Then it gets a second chance.
test.describe.configure({ timeout: 8 * 60_000, retries: process.platform === 'win32' ? 1 : 0 });

/** Seconds at sixteen breaths a minute, before it's fourteen. */
const CHANGE = 180;
const PERSON = path.join(os.tmpdir(), 'within-two-person.mjpeg');

type Camera = () => Promise<{ film: number; clock: number }>;

let app: Opened;
test.beforeAll(async () => {
  // It takes a minute, or several on a machine with other things to do.
  test.setTimeout(10 * 60_000);
  await film(PERSON, [
    { perMinute: 16, seconds: CHANGE },
    { perMinute: 14, seconds: CHANGE },
  ]);
});
test.afterEach(async () => app?.close());
test.afterAll(() => fs.rmSync(PERSON, { force: true }));

test('two minutes with somebody: sixteen breaths, then fourteen', async () => {
  const { page, camera } = await meet('someone');
  const first = await minute(page, camera, 'Fingers in place', 16, 17);
  await title(page, 'Now say it');
  // Presage's rate looks back over 30 seconds, and all of them have to be from the second part.
  await expect.poll(async () => (await camera()).film, { timeout: 200_000 }).toBeGreaterThan(CHANGE + 40);
  const second = await minute(page, camera, 'Start the second minute', 14, 18);
  await compare(page, [first, second], ['First minute', 'Second minute']);
});

test('a minute on your own, with the chest drawn live', async () => {
  const { page, camera } = await meet('yourself');
  await expect(page.locator('.dial-wave')).toBeVisible();
  await page.waitForTimeout(12_000);
  await page.screenshot({ path: test.info().outputPath('live.png') });
  const shown = await minute(page, camera, 'Start the minute', 16, 16);
  await compare(page, [shown], ['On your own']);
});

test('a busy computer loses pictures, but the app never stands still', async () => {
  const { page } = await meet('yourself');
  os.setPriority(app.child.pid as number, os.constants.priority.PRIORITY_NORMAL);
  for (const times of [1, 2, 4, 8]) {
    const others = Array.from({ length: times * os.cpus().length }, () =>
      spawn(process.execPath, ['-e', 'for (;;);']),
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
  // Windows often has updates of its own to do on GitHub's small machine. The app goes first.
  const { PRIORITY_HIGH } = os.constants.priority;
  if (process.platform === 'win32') os.setPriority(app.child.pid as number, PRIORITY_HIGH);
  const { page } = app;
  await page.evaluate((key) => window.withinTwo.saveKey(key), key);
  await page.reload();
  await sitDown(page, kind);
  // With somebody else, the picture makes way for a plain watch.
  const clear = page.getByRole('heading', {
    name: kind === 'someone' ? 'Fingers on the wrist' : 'Ready when you are',
  });
  const slow = page.getByRole('heading', { name: 'The camera is too slow' });
  let camera = await pretendCamera(page);
  await wait(page, clear.or(slow), 85);
  if (await slow.isVisible()) {
    await button(page, 'Try again').click();
    camera = await pretendCamera(page);
    await wait(page, clear, 85);
  }
  return { page, camera };
}

/** Tells how much of its film the pretend camera has shown, next to the clock. Both in seconds. */
async function pretendCamera(page: Page): Promise<Camera> {
  const stream = await page.waitForFunction(() => document.querySelector('video')?.srcObject as MediaStream);
  return () =>
    stream.evaluate((stream, fps) => {
      const [track] = stream.getVideoTracks() as unknown as { stats: { totalFrames: number } }[];
      return { film: (track?.stats.totalFrames ?? 0) / fps, clock: performance.now() / 1000 };
    }, FPS);
}

/**
 * Starts a minute, waits for its end, and types in what the learner would have counted. Returns how many
 * breaths the camera showed in it: when the computer is busy, the film falls behind the clock, and it's fewer.
 */
async function minute(page: Page, camera: Camera, start: string, perMinute: number, count: number) {
  const before = await camera();
  await button(page, start).click();
  await wait(page, page.getByLabel('Your count'), 75);
  const after = await camera();
  await page.getByLabel('Your count').fill(String(count));
  await page.keyboard.press('Enter');
  const speed = (after.film - before.film) / (after.clock - before.clock);
  return Math.round(perMinute * speed * 10) / 10;
}

/** Waits for something to come up. If it doesn't, the error says what the screen said instead. */
async function wait(page: Page, there: Locator, seconds: number) {
  await there.waitFor({ timeout: seconds * 1000 }).catch(async () => {
    const says = await page.innerText('main', { timeout: 5000 });
    throw new Error(`Nothing after ${seconds} seconds. The screen says: ${says.replace(/\s+/g, ' ')}`);
  });
}

/** Looks at the result and at each minute again, and holds it against the breaths the camera showed. */
async function compare(page: Page, shown: number[], names: string[]) {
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
    rows.push([name, String(shown[i]), counted[i] ?? 'no answer', rate]);
  }
  report(rows);
  // Of 14.8 breaths, a minute has 14 or 15 tops. Of 16 it always has 16.
  for (const [i, breaths] of shown.entries()) {
    expect(Math.abs(Number(counted[i]) - breaths), `${counted[i]} for ${breaths}`).toBeLessThan(1);
  }
}

/** Prints a table, on GitHub also at the top of the run's page. */
function report(rows: string[][]) {
  const head = ['Minute', 'Breaths shown', "The app's count", "Presage's own rate"];
  const table = [head, head.map(() => '---'), ...rows].map((row) => `| ${row.join(' | ')} |`).join('\n');
  console.log(table);
  if (summary) fs.appendFileSync(summary, `${table}\n\n`);
}
