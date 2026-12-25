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
 * Opens a page with its clock standing still, so time only passes when a test says so. The breaths are
 * always the same too, 5, 6 and 20 of them, unless the test wants new ones. Keeps everything that goes
 * wrong on the page, a blocked script or an outside request included.
 */
async function visit(
  browser: Browser,
  at: string,
  options: BrowserContextOptions = {},
  breaths: 'the same' | 'new' = 'the same',
) {
  const page = await (await browser.newContext(options)).newPage();
  if (breaths === 'the same')
    await page.addInitScript(() => {
      Math.random = () => 0.5;
    });
  const problems: string[] = [];
  page.on('console', (message) => message.type() !== 'log' && problems.push(message.text()));
  page.on('pageerror', (error) => problems.push(error.message));
  page.on('request', (request) => {
    if (!/^(data|blob):/.test(request.url()) && !request.url().startsWith(site.address))
      problems.push(request.url());
  });
  await page.clock.install();
  await page.goto(new URL(at, site.address).href);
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
    // A thumb may still be tapping when the time is up, so nothing moves under it.
    const plus = () => button(page, 'One more').boundingBox();
    const place = await plus();
    await pass(page, 17);
    await expect(page.getByText('Time. What did you get?')).toBeVisible();
    expect(await plus()).toEqual(place);
    await expect(box).toHaveValue('4');
    await expect(button(page, 'Check my count')).toBeInViewport({ ratio: 1 });
    if (options !== phone) await expect(box).toBeFocused();
    await box.fill('');
    await button(page, 'Check my count').click();
    await expect(page.getByText('A whole number from 1 to 60.')).toBeVisible();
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
    // After a miss, seeing it comes first, and the buttons stay where they are.
    const buttons = page.locator('.hero-words .button');
    await expect(buttons).toHaveText(['Watch it back', 'Try a harder one']);
    await expect(page.getByText('A mark without one is a breath you missed.')).toBeVisible();
    await expect(page.locator('.dial-press')).toHaveCount(4);
    await readable(page, 'result');
    await button(page, 'Watch it back').click();
    await pass(page, 7);
    await expect(page.locator('.dial-mark')).toHaveCount(2);
    await expect(page.locator('.so-far dd')).toHaveText('2');
    await expect(page.locator('.so-far')).toBeInViewport({ ratio: 1 });
    await expect(buttons).toHaveText(['Watch it back', 'Try a harder one']);
    await readable(page, 'watching it back');

    await button(page, 'Try a harder one').click();
    await button(page, 'Start the clock').click();
    await pass(page, 21);
    await box.fill('6');
    await box.press('Enter');
    await pass(page, 3);
    await title(page, 'Exactly right');
    await expect(buttons.first()).toHaveText('Try the full minute');
    await expect(page.getByText('in a row')).toHaveCount(0);
    // Nothing to look at for somebody who counted in their head.
    await expect(page.locator('.dial-press')).toHaveCount(0);
    await expect(page.getByText('your presses')).toHaveCount(0);

    // The last one is a minute that somebody really breathed.
    await button(page, 'Try the full minute').click();
    await title(page, 'Count the whole minute');
    await expect(page.getByText("Presage's SmartSpectra SDK measured it")).toBeVisible();
    await expect(page.getByText('The person is a drawing. The breathing is real.')).toBeVisible();
    await button(page, 'Start the clock').click();
    await pass(page, 61);
    await expect(page.locator('.dial-wave')).toHaveCount(0);
    await box.fill('18');
    await box.press('Enter');
    await pass(page, 3);
    await title(page, 'Within two');
    await expect(page.locator('.dial-mark')).toHaveCount(20);
    await expect(page.locator('.dial-wave')).toBeVisible();
    await expect(page.getByText('Its own rate was 20.1 a minute, which fits the marks')).toBeVisible();
    await expect(page.getByText('Two right in a row.')).toBeVisible();
    await expect(page.getByText('A recording breathes the same whatever you tell it.')).toBeVisible();
    await readable(page, 'the minute');
    // Twice as fast, so half of it is gone after 15 seconds.
    await button(page, 'Watch it back, twice as fast').click();
    await pass(page, 15);
    await expect(page.getByRole('img', { name: 'Second 30 of 60' })).toBeVisible();
    await expect(page.locator('.so-far dd')).toHaveText('10');
    await readable(page, 'watching the minute back');

    // The next minute is somebody else's, who breathes less often.
    await button(page, 'Go again').click();
    await pass(page, 61);
    await box.fill('17');
    await box.press('Enter');
    await pass(page, 3);
    await title(page, 'Exactly right');
    await expect(page.locator('.dial-mark')).toHaveCount(17);
    await expect(page.getByText('Three right in a row.')).toBeVisible();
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
  await expect(marks).toHaveCount(18);
  await expect(middle).toHaveText('18');
  await expect(panel).toContainText('16 of 16');
  await expect(panel).toContainText("The marks and Presage's rate agree");
  await button(page, 'Play it, six times as fast').click();
  await pass(page, 5);
  const halfway = await marks.count();
  expect(halfway).toBeGreaterThan(5);
  expect(halfway).toBeLessThan(12);
  await expect(middle).toHaveText(String(halfway));
  await pass(page, 6);
  await expect(marks).toHaveCount(18);
  // The other person's session begins with a minute that gets no answer.
  await page.getByRole('radio', { name: 'CrossRoads' }).check();
  await expect(marks).toHaveCount(0);
  await expect(middle).toHaveText('No answer');
  await expect(panel).toContainText("Presage wasn't sure for long enough");
  await expect(panel).toContainText('15, not used');
  await expect(panel).toContainText('8 of 13');
  // There are more of them, for another reason, and later ones that do get one.
  await page.getByRole('slider').fill('100');
  await expect(panel).toContainText("The marks and Presage's rate don't agree");
  await expect(panel).toContainText('17, not used');
  await expect(panel).toContainText('20 of 20');
  await page.getByRole('slider').fill('148');
  await expect(marks).toHaveCount(20);
  await expect(panel).toContainText('so this minute gets an answer');
  await readable(page, 'the recording');
  await page.getByRole('slider').fill('20');
  await readable(page, 'a minute without an answer');
  expect(problems).toEqual([]);
});

test('plays from the keyboard alone, and the page stays where it is', async ({ browser }) => {
  // So low that the space bar would scroll it.
  const { page } = await visit(browser, '/', { viewport: { width: 1366, height: 500 } });
  const box = page.getByLabel('How many did you count?');
  const scrolled = () => page.evaluate(() => scrollY);
  await button(page, 'Start the clock').focus();
  await page.evaluate(() => scrollTo({ top: 40, behavior: 'instant' }));
  await page.keyboard.press('Enter');
  await pass(page, 2);
  await page.keyboard.press('Space');
  await page.keyboard.press('+');
  await page.keyboard.press('=');
  await expect(box).toHaveValue('3');
  // Nothing on the page has the focus any more after a click on the watch.
  await page.locator('.hero .dial').click();
  await page.keyboard.press('Space');
  await expect(box).toHaveValue('4');
  await box.focus();
  await page.keyboard.press('+');
  await page.keyboard.press('Space');
  await page.keyboard.press('-');
  await expect(box).toHaveValue('5');
  // Together with Ctrl, the plus key is the browser's.
  const taken = await page.evaluate(() => {
    const zoom = { key: '+', ctrlKey: true, bubbles: true, cancelable: true };
    const places = [document.body, document.querySelector('.count-box input') as Element];
    return places.map((place) => !place.dispatchEvent(new KeyboardEvent('keydown', zoom)));
  });
  expect(taken).toEqual([false, false]);
  await expect(box).toHaveValue('5');
  expect(await scrolled()).toBe(40);

  await pass(page, 19);
  await expect(box).toBeFocused();
  await page.keyboard.press('Enter');
  await pass(page, 3);
  await title(page, 'Exactly right');
  await page.keyboard.press('Enter');
  await expect(page.getByText('much less evenly')).toBeVisible();
  await page.keyboard.press('Enter');
  await pass(page, 1);
  await expect(page.getByRole('img', { name: 'Second 1 of 20' })).toBeVisible();
  expect(await scrolled()).toBe(40);

  // Once the clock has stopped, the space bar is the page's again.
  await pass(page, 20);
  await page.locator('.hero .dial').click();
  await page.keyboard.press('Space');
  await expect.poll(scrolled).toBeGreaterThan(100);
});

test('still has a full minute when the recording of a real person does not arrive', async ({ browser }) => {
  const { page } = await visit(browser, '/');
  await page.route(/recording/, (route) => route.abort());
  const box = page.getByLabel('How many did you count?');
  for (const [count, next] of [
    ['5', 'Try a harder one'],
    ['6', 'Try the full minute'],
  ] as const) {
    await button(page, 'Start the clock').click();
    await pass(page, 21);
    await box.fill(count);
    await box.press('Enter');
    await pass(page, 3);
    await button(page, next).click();
  }
  await expect(page.getByText('This one is a drawing, not a filmed person.')).toBeVisible();
  await expect(page.locator('.hero').getByText('Presage')).toHaveCount(0);
  await button(page, 'Start the clock').click();
  await pass(page, 61);
  await box.fill('16');
  await box.press('Enter');
  await pass(page, 3);
  await title(page, 'Exactly right');
  await expect(page.locator('.dial-wave')).toHaveCount(0);
  await expect(page.getByText('A drawing breathes the same whatever you tell it.')).toBeVisible();
});

test('puts a dot where somebody pressed, unless they changed the number afterwards', async ({ browser }) => {
  const { page } = await visit(browser, '/');
  const dots = page.locator('.dial-press');
  await button(page, 'Start the clock').click();
  await pass(page, 2);
  await page.keyboard.press('Space');
  await pass(page, 3);
  await button(page, 'One more').click();
  await button(page, 'One more').click();
  await button(page, 'One fewer').click();
  await pass(page, 5);
  await page.keyboard.press('+');
  await pass(page, 11);
  await page.keyboard.press('Enter');
  await pass(page, 3);
  await title(page, 'You missed two');
  await expect(dots).toHaveCount(3);
  const seconds = await dots.evaluateAll((all) =>
    all.map((dot) => Math.round(Number(/[\d.]+/.exec(dot.getAttribute('transform') ?? '')?.[0]) / 6)),
  );
  expect(seconds).toEqual([2, 5, 10]);

  await button(page, 'Go again').click();
  await pass(page, 2);
  await page.keyboard.press('Space');
  await pass(page, 20);
  await page.getByLabel('How many did you count?').fill('4');
  await page.keyboard.press('Enter');
  await pass(page, 3);
  await title(page, 'You missed one');
  await expect(dots).toHaveCount(0);
  await expect(page.getByText('your presses')).toHaveCount(0);
});

test('has new breaths every round', async ({ browser }) => {
  const { page } = await visit(browser, '/', {}, 'new');
  const marks = page.locator('.dial-mark');
  const seen = new Set<string>();
  await button(page, 'Start the clock').click();
  for (let round = 0; round < 6; round++) {
    await pass(page, 21);
    await page.getByLabel('How many did you count?').fill('5');
    await page.keyboard.press('Enter');
    await pass(page, 3);
    const count = await marks.count();
    expect(count).toBeGreaterThan(3);
    expect(count).toBeLessThan(7);
    await title(page, count === 5 ? 'Exactly right' : count === 6 ? 'You missed one' : 'One too many');
    const at = () => marks.evaluateAll((all) => all.map((mark) => mark.outerHTML).join());
    const before = await at();
    seen.add(before);
    // Watching it back shows the same ones.
    await button(page, 'Watch it back').click();
    await pass(page, 21);
    expect(await at()).toBe(before);
    await button(page, 'Go again').click();
    await expect(marks).toHaveCount(0);
  }
  expect(seen.size).toBe(6);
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
