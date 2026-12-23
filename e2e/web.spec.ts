import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { type Browser, type BrowserContextOptions, devices, expect, type Page, test } from '@playwright/test';
import { serve } from '../scripts/serve.ts';
import { accessible, remembered } from './inspect.ts';

const web = path.resolve(import.meta.dirname, '../apps/web');
const { defaultBrowserType: _, ...phone } = devices['iPhone 14'];
const SIZES: Record<string, BrowserContextOptions> = {
  'a laptop': { viewport: { width: 1366, height: 650 } },
  'a phone': phone,
};

let site: Awaited<ReturnType<typeof serve>>;
test.beforeAll(async () => {
  site = await serve(`${web}/dist`);
});
test.afterAll(() => site.close());

/**
 * Opens a page with its clock standing still, so time only passes when a test says so. Keeps
 * everything that goes wrong on it, a blocked script or an outside request included.
 */
async function visit(
  browser: Browser,
  at: string,
  options: BrowserContextOptions = {},
  address = site.address,
) {
  const page = await (await browser.newContext(options)).newPage();
  const problems: string[] = [];
  page.on('console', (message) => message.type() !== 'log' && problems.push(message.text()));
  page.on('pageerror', (error) => problems.push(error.message));
  page.on('request', (request) => {
    if (!/^(data|blob):/.test(request.url()) && !request.url().startsWith(address))
      problems.push(request.url());
  });
  await page.clock.install();
  await page.goto(new URL(at, address).href);
  await page.evaluate(() => document.fonts.ready);
  await hold(page);
  return { page, problems };
}

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const title = (page: Page, text: string) =>
  expect(page.getByRole('heading', { level: 1, name: text, exact: true })).toBeVisible();
/** Lets time pass, without drawing every frame of it. */
const pass = async (page: Page, seconds: number) => {
  await page.clock.runFor(50);
  await page.clock.fastForward(seconds * 1000);
  await page.clock.runFor(50);
};
const hold = async (page: Page) => page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1000);
/** The accessibility check waits on the page's own clock. */
const readable = async (page: Page, name: string) => {
  await page.clock.resume();
  await accessible(page, name);
  await hold(page);
};
const sideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);

for (const [size, options] of Object.entries(SIZES)) {
  test(`count all three, on ${size}`, async ({ browser }) => {
    const { page, problems } = await visit(browser, '/', options);
    const box = page.getByLabel('How many did you count?');
    await title(page, 'Count my breathing');
    await readable(page, 'ready');

    // The watch and the count have to be in view together, or nobody could count.
    const inPlace = async () => {
      await expect(page.locator('.hero .dial')).toBeInViewport({ ratio: 0.97 });
      await expect(page.locator('.count-box')).toBeInViewport({ ratio: 1 });
    };
    await button(page, 'Start the clock').click();
    // The page glides there in real time. Playwright would scroll to the button by itself and cancel that.
    await inPlace();
    await pass(page, 4);
    for (let i = 0; i < 4; i++) await button(page, 'One more').click();
    await expect(page.getByRole('img', { name: 'Second 4 of 20' })).toBeVisible();
    await inPlace();
    await readable(page, 'counting');
    await pass(page, 17);
    await expect(box).toHaveValue('4');
    await expect(button(page, 'Check my count')).toBeInViewport({ ratio: 1 });
    if (options !== phone) await expect(box).toBeFocused();
    await box.fill('');
    await button(page, 'Check my count').click();
    await expect(page.getByText('A whole number, 1 or more.')).toBeVisible();
    await readable(page, 'asking');
    await box.fill('4');
    await button(page, 'Check my count').click();

    await title(page, 'You missed one');
    await expect(
      page.getByText('You counted 4 and there were 5. One out every 20 seconds is three out after a minute'),
    ).toBeVisible();
    await pass(page, 2);
    await expect(page.locator('.dial-mark')).toHaveCount(5);
    await readable(page, 'result');
    await button(page, 'Watch it back').click();
    await pass(page, 7);
    await expect(page.locator('.dial-mark')).toHaveCount(2);

    await button(page, 'Try a harder one').click();
    await button(page, 'Start the clock').click();
    await pass(page, 21);
    await box.fill('6');
    await box.press('Enter');
    await title(page, 'Exactly right');
    await button(page, 'Try the full minute').click();
    await title(page, 'Count the whole minute');
    await button(page, 'Start the clock').click();
    await pass(page, 61);
    await box.fill('18');
    await box.press('Enter');
    await title(page, 'Within two');
    expect(await sideways(page)).toBe(0);
    expect(problems).toEqual([]);
    // The terms promise no cookies, and nothing else is kept either.
    expect(await remembered(page)).toEqual([]);
    expect(await page.context().cookies()).toEqual([]);
  });

  test(`every page reads well on ${size}`, async ({ browser }) => {
    for (const at of ['/', '/judges', '/terms']) {
      const { page, problems } = await visit(browser, at, options);
      await page.locator('footer').scrollIntoViewIfNeeded();
      await readable(page, at);
      expect(await sideways(page), at).toBe(0);
      expect(problems, at).toEqual([]);
    }
  });
}

test('starting again puts the clock back', async ({ browser }) => {
  const { page } = await visit(browser, '/');
  await button(page, 'Start the clock').click();
  await pass(page, 9);
  await expect(page.getByRole('img', { name: 'Second 9 of 20' })).toBeVisible();
  await button(page, 'Start again').click();
  await pass(page, 1);
  await expect(page.getByRole('img', { name: 'Second 1 of 20' })).toBeVisible();
});

test('stands still for people who asked for less motion', async ({ browser }) => {
  const { page } = await visit(browser, '/', { reducedMotion: 'reduce' });
  const picture = () => page.locator('canvas').evaluate((canvas: HTMLCanvasElement) => canvas.toDataURL());
  await page.clock.runFor(500);
  const before = await picture();
  await page.clock.runFor(1700);
  expect(await picture()).toBe(before);
});

test('reads without any script, and every link inside it goes somewhere', async ({ browser }) => {
  const page = await (await browser.newContext({ javaScriptEnabled: false })).newPage();
  const inside = new Set<string>();
  for (const at of ['/', '/judges', '/terms']) {
    await page.goto(new URL(at, site.address).href);
    await expect(page.locator('h1')).toBeVisible();
    for (const link of await page.locator('a').all()) {
      const to = await link.evaluate((element: HTMLAnchorElement) => element.href);
      if (to.startsWith(site.address)) inside.add(to);
      else expect(to, `a link on ${at}`).toMatch(/^https:/);
    }
  }
  for (const to of inside) {
    expect((await page.request.get(to)).status(), to).toBe(200);
    await page.goto(to);
    const { hash } = new URL(to);
    if (hash) await expect(page.locator(hash), to).toHaveCount(1);
  }
});

test('says so when there is no such page', async ({ browser }) => {
  const page = await browser.newPage();
  expect((await page.goto(`${site.address}nothing`))?.status()).toBe(404);
  await title(page, "There's no page here");
});

test.describe('with a film', () => {
  let folder: string;
  let filmed: typeof site;
  test.beforeAll(async ({ browser }) => {
    folder = fs.mkdtempSync(path.join(os.tmpdir(), 'within-two-web-'));
    const clips = path.join(folder, 'clips.ts');
    const out = path.join(folder, 'dist');
    fs.writeFileSync(
      clips,
      `export const CLIPS = [{ seconds: 3, tops: [0.8, 2.1], intro: 'A test film.', film: { video: '/film.webm', still: '/icon-180.png' } }];`,
    );
    execFileSync('node', [`${web}/build.mjs`], {
      env: { ...process.env, CLIPS: clips, OUT: out },
      stdio: 'pipe',
    });
    fs.writeFileSync(path.join(out, 'film.webm'), await film(browser));
    filmed = await serve(out);
  });
  test.afterAll(async () => {
    await filmed.close();
    fs.rmSync(folder, { recursive: true, force: true });
  });

  test('counts by the film, not by the clock on the wall', async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 1366, height: 650 } });
    const page = await context.newPage();
    const problems: string[] = [];
    page.on('console', (message) => problems.push(message.text()));
    // Half a second into the film the connection stalls for a while.
    await page.goto(filmed.address);
    const video = page.locator('video');
    await expect.poll(() => video.evaluate((film: HTMLVideoElement) => film.readyState)).toBe(4);
    await button(page, 'Start the clock').click();
    await expect
      .poll(() => video.evaluate((film: HTMLVideoElement) => film.currentTime))
      .toBeGreaterThan(0.3);
    await video.evaluate((film: HTMLVideoElement) => film.pause());
    await page.waitForTimeout(3500);
    await expect(button(page, 'Check my count')).toHaveCount(0);
    await video.evaluate((film: HTMLVideoElement) => film.play());
    await expect(button(page, 'Check my count')).toBeVisible();
    await page.keyboard.type('2');
    await page.keyboard.press('Enter');
    await title(page, 'Exactly right');
    await expect(video).toBeHidden();
    await button(page, 'Watch it back').click();
    await expect(video).toBeVisible();
    await expect(page.locator('.dial-mark')).toHaveCount(1);
    await expect(page.locator('.dial-mark')).toHaveCount(2);
    await expect(page.getByText('drawing')).toHaveCount(0);
    expect(problems).toEqual([]);
    await context.close();
  });

  test('draws the same breaths when the film will not load', async ({ browser }) => {
    const page = await browser.newPage();
    await page.route('**/film.webm', (route) => route.abort());
    await page.goto(filmed.address);
    await expect(
      page.getByText("The film didn't load, so this is a drawing with the same breaths."),
    ).toBeVisible();
    await button(page, 'Start the clock').click();
    await expect(button(page, 'Check my count')).toBeVisible();
    await page.close();
  });
});

/** Records three seconds of a moving square. */
async function film(browser: Browser): Promise<Buffer> {
  const page = await browser.newPage();
  const data = await page.evaluate(async () => {
    const canvas = Object.assign(document.createElement('canvas'), { width: 320, height: 180 });
    const pen = canvas.getContext('2d') as CanvasRenderingContext2D;
    const recorder = new MediaRecorder(canvas.captureStream(30), { mimeType: 'video/webm' });
    const pieces: Blob[] = [];
    recorder.ondataavailable = ({ data }) => pieces.push(data);
    const stopped = new Promise((resolve) => {
      recorder.onstop = resolve;
    });
    recorder.start();
    const began = performance.now();
    while (performance.now() - began < 3200) {
      pen.fillStyle = '#c6d3e1';
      pen.fillRect(0, 0, 320, 180);
      pen.fillStyle = '#10213f';
      pen.fillRect((performance.now() - began) / 12, 60, 60, 60);
      await new Promise(requestAnimationFrame);
    }
    recorder.stop();
    await stopped;
    const bytes = new Uint8Array(await new Blob(pieces).arrayBuffer());
    return btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join(''));
  });
  await page.close();
  return Buffer.from(data, 'base64');
}
