import path from 'node:path';
import { type Browser, type BrowserContextOptions, devices, expect, type Page, test } from '@playwright/test';
import { accessible, remembered } from './inspect.ts';
import { serve } from './serve.ts';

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

    // The words wait for the last mark, or they would give away what the marks are about to show.
    const verdict = page.getByText('You counted 4 and there were 5. One out every 20 seconds is three out');
    await title(page, 'Breath by breath');
    await expect(verdict).toBeHidden();
    await pass(page, 3);
    await expect(page.locator('.dial-mark')).toHaveCount(5);
    await title(page, 'You missed one');
    await expect(verdict).toBeVisible();
    // After a miss, seeing it comes first.
    await expect(page.locator('.hero-words .button').first()).toHaveText('Watch it back');
    await readable(page, 'result');
    await button(page, 'Watch it back').click();
    await pass(page, 7);
    await expect(page.locator('.dial-mark')).toHaveCount(2);

    await button(page, 'Try a harder one').click();
    await button(page, 'Start the clock').click();
    await pass(page, 21);
    await box.fill('6');
    await box.press('Enter');
    await pass(page, 3);
    await title(page, 'Exactly right');
    await expect(page.locator('.hero-words .button').first()).toHaveText('Try the full minute');
    await button(page, 'Try the full minute').click();
    await title(page, 'Count the whole minute');
    await button(page, 'Start the clock').click();
    await pass(page, 61);
    await box.fill('18');
    await box.press('Enter');
    await pass(page, 3);
    await title(page, 'Within two');
    await expect(page.getByText('A drawing breathes the same whatever you tell it.')).toBeVisible();
    await readable(page, 'the minute');
    expect(await sideways(page)).toBe(0);
    expect(problems).toEqual([]);
    // The terms promise no cookies, and nothing else is kept either.
    expect(await remembered(page)).toEqual([]);
    expect(await page.context().cookies()).toEqual([]);
  });

  test(`every page reads well on ${size}`, async ({ browser }) => {
    for (const at of ['/', '/film', '/judges', '/terms']) {
      const { page, problems } = await visit(browser, at, options);
      await page.locator('footer').scrollIntoViewIfNeeded();
      await readable(page, at);
      expect(await sideways(page), at).toBe(0);
      expect(problems, at).toEqual([]);
    }
  });
}

test('counts a real recording, and refuses where Presage was unsure', async ({ browser }) => {
  const { page, problems } = await visit(browser, '/judges');
  const panel = page.locator('.recorded');
  const marks = panel.locator('.dial-mark');
  const middle = panel.locator('.dial-middle');
  await expect(marks).toHaveCount(17);
  await expect(middle).toHaveText('17');
  await expect(panel).toContainText("The marks and Presage's rate agree");
  await button(page, 'Play it, six times as fast').click();
  await pass(page, 5);
  const halfway = await marks.count();
  expect(halfway).toBeGreaterThan(5);
  expect(halfway).toBeLessThan(12);
  await expect(middle).toHaveText(String(halfway));
  await pass(page, 6);
  await expect(marks).toHaveCount(17);
  await page.getByRole('slider').fill('20');
  await expect(marks).toHaveCount(0);
  await expect(middle).toHaveText('No answer');
  await expect(panel).toContainText("Presage wasn't sure for long enough");
  await readable(page, 'the recording');
  expect(problems).toEqual([]);
});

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
  for (const at of ['/', '/film', '/judges', '/terms']) {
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

test('the film plays, and its captions say what the page says', async ({ browser }) => {
  const page = await browser.newPage();
  await page.goto(`${site.address}film`);
  const film = page.locator('video');
  const captions = await film.evaluate(async (element: HTMLVideoElement) => {
    const { track } = element.querySelector('track') as HTMLTrackElement;
    track.mode = 'hidden';
    element.muted = true;
    await element.play();
    while (!track.cues?.length) await new Promise((soon) => setTimeout(soon, 50));
    return [...track.cues].map((cue) => (cue as VTTCue).text).join(' ');
  });
  await expect
    .poll(() => film.evaluate((element: HTMLVideoElement) => element.currentTime))
    .toBeGreaterThan(0.5);
  const heard = await page.locator('td[data-is="You hear"]').allTextContents();
  expect(captions.replaceAll('’', "'")).toBe(heard.join(' '));
});

test('says so when there is no such page', async ({ browser }) => {
  const page = await browser.newPage();
  expect((await page.goto(`${site.address}nothing`))?.status()).toBe(404);
  await title(page, "There's no page here");
});
