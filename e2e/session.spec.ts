import { once } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { expect, type Page, test } from '@playwright/test';
import { inspect } from './inspect.ts';
import { asked, button, files, holding, type Opened, open, sitDown, title } from './open.ts';

let app: Opened;
test.afterEach(async () => app?.close());

/** Words that would give the first minute away. */
const GIVES_AWAY = /breath|respirat|inhale|exhale|lung/i;

test('two minutes, from the first screen to keeping the numbers', async () => {
  app = await open();
  const { page, folder } = app;
  await title(page, "Count someone's breathing");
  await inspect(page, 'home');
  await button(page, 'Count someone').click();
  await title(page, 'Before they sit down');
  await inspect(page, 'before they sit down');
  await button(page, 'Call them over').click();
  await title(page, "You'll be on camera for about four minutes");
  await inspect(page, 'agree');
  await button(page, "I'm 18 or over and I agree").click();

  await title(page, 'Fingers on the wrist');
  await expect(page.getByText('Measuring', { exact: true })).toBeVisible();
  await inspect(page, 'the picture is clear');
  expect(await page.innerText('body')).not.toMatch(GIVES_AWAY);
  // A line that moves with their chest would give it away as well.
  await expect(page.locator('.dial-wave')).toHaveCount(0);
  await button(page, 'Fingers in place').click();
  await title(page, 'What did you get?');
  await expect(page.getByLabel('Your count')).toBeFocused();
  await inspect(page, 'count');
  expect(await page.innerText('body')).not.toMatch(GIVES_AWAY);
  await page.keyboard.press('Enter');
  await expect(page.getByText('A whole number from 1 to 60.')).toBeVisible();
  // Not quietly turned into 25.
  await page.keyboard.type('2.5');
  await page.keyboard.press('Enter');
  await title(page, 'What did you get?');
  await page.getByLabel('Your count').fill('16');
  await page.keyboard.press('Enter');

  await title(page, 'Now say it');
  await expect(page.getByText("I'm going to count your breathing for one minute.")).toBeVisible();
  await inspect(page, 'tell');
  await button(page, 'Start the second minute').click();
  await page.getByLabel('Your count').fill('18');
  await button(page, 'See how you did').click();

  await expect(page.getByRole('heading', { level: 1, name: /once they were told$/ })).toBeVisible();
  await expect(page.getByText('Camera off')).toHaveCount(0);
  await expect(button(page, 'Watch it back')).toBeEnabled();
  await inspect(page, 'result');
  const [first] = await page.locator('[data-count]').allInnerTexts();

  await button(page, 'Watch it back').click();
  await title(page, 'Watch it back');
  await expect(page.locator('video')).toBeVisible();
  await expect(button(page, 'Play again')).toBeVisible();
  await inspect(page, 'watch it back');
  // Both videos exist now, and no piece of them is on the disk. A recording starts with these four bytes.
  expect(holding(folder, Buffer.from([0x1a, 0x45, 0xdf, 0xa3]))).toEqual([]);
  await expect(page.locator('.dial-mark')).toHaveCount(Number(first));
  await expect(page.locator('.dial-wave')).toBeVisible();
  await page.getByRole('slider', { name: 'Second' }).fill('30');
  const half = await page.locator('.dial-mark').count();
  expect(half).toBeGreaterThan(5);
  expect(half).toBeLessThan(Number(first));
  await button(page, 'Told first').click();
  await expect(button(page, 'Play again')).toBeVisible();
  await button(page, 'Back to the result').click();
  // Seen once, so it doesn't play all over again. That would take seven seconds.
  await expect(button(page, 'Watch it back')).toBeEnabled({ timeout: 5000 });

  await button(page, 'Finish').click();
  await title(page, 'Keep the numbers?');
  await inspect(page, 'finish');
  expect(files(folder).filter((file) => file.endsWith('kept-counts.json'))).toEqual([]);
  await button(page, 'Keep').click();
  await title(page, 'Another go?');
  await inspect(page, 'another go');
  await button(page, 'Home').click();
  await expect(page.getByText(/Not told when: you 16, camera \d+/)).toBeVisible();
  await inspect(page, 'home with counts');

  const kept = JSON.parse(fs.readFileSync(path.join(folder, 'kept-counts.json'), 'utf8'));
  expect(kept).toHaveLength(1);
  expect(Object.keys(kept[0]).sort()).toEqual(['day', 'demo', 'kind', 'minutes']);
  expect(kept[0].minutes.map((minute: object) => Object.keys(minute).sort())).toEqual([
    ['camera', 'yours'],
    ['camera', 'yours'],
  ]);

  await button(page, 'Settings').click();
  await expect(page.getByText('Demo.', { exact: true })).toBeVisible();
  await inspect(page, 'settings');
  await button(page, 'Delete all counts').click();
  await expect(page.getByText('None kept.')).toBeVisible();
  expect(files(folder).some((file) => file.endsWith('kept-counts.json'))).toBe(false);
  await button(page, 'Terms and privacy').click();
  await expect(page.getByText('Demo.', { exact: true })).toBeVisible();
  await inspect(page, 'terms');
});

test('keeps recordings out of files even when memory runs short', async () => {
  app = await open();
  const { page, folder, temporary } = app;
  // As much as two minutes of video. Chromium looks after a page's recordings, and moves big ones to the disk.
  await page.evaluate(() => {
    const parts = Array.from({ length: 30 }, (_, i) => new Blob([new Uint8Array(1e6).fill(i)]));
    Object.assign(window, { recording: new Blob(parts) });
  });
  const tools = await page.context().browser()?.newBrowserCDPSession();
  for (const level of ['moderate', 'critical'] as const) {
    await tools?.send('Memory.simulatePressureNotification', { level });
    await page.waitForTimeout(1500);
  }
  const big = [...files(folder), ...files(temporary)].filter((file) => fs.statSync(file).size > 500_000);
  expect(big).toEqual([]);
});

// The other tests run the clock 40 times too fast, and a slow computer would miss these screens.
test('gives nothing away when the first minute starts', async () => {
  const speed = 3;
  app = await open({ speed });
  const { page } = app;
  await sitDown(page);
  await title(page, 'Getting a clear picture');
  await expect(page.locator('video')).toBeVisible();
  await inspect(page, 'check');

  await title(page, 'Fingers on the wrist');
  // The watch shows nobody. The demo's person sits beside it, before the minute and during it.
  await expect(page.locator('.dial video')).toHaveCount(0);
  await expect(page.locator('.beside video')).toBeVisible();
  // The demo's own way to its end is the one thing that may come, some seconds in.
  const words = async () => (await page.innerText('body')).replace('Skip to the end', '').trim();
  const before = await words();
  // How far the hand is from where it would be if it had just carried on, in seconds.
  const jump = await page.evaluate(async (speed) => {
    const turned = () => document.querySelector('.dial-top g')?.getAttribute('transform') ?? '';
    const hand = () => Number(/rotate\(([\d.]+)/.exec(turned())?.[1]) / 6;
    const [from, at] = [hand(), performance.now()];
    document.querySelector<HTMLElement>('main button')?.click();
    await new Promise((done) => setTimeout(done, 700));
    const passed = ((performance.now() - at) / 1000) * speed;
    return Math.abs(((hand() - from - passed + 90) % 60) - 30);
  }, speed);
  await expect(button(page, 'Fingers in place')).toHaveAttribute('aria-pressed', 'true');
  expect(jump).toBeLessThan(4);
  expect(await words()).toBe(before);
  expect(before).not.toMatch(GIVES_AWAY);
  await expect(page.getByRole('navigation').getByText('Measuring')).toBeVisible();
  await expect(page.locator('.beside video')).toBeVisible();
  await inspect(page, 'first minute');
  await page.getByLabel('Your count').fill('16');
  await button(page, 'Next').click();
  await button(page, 'Start the second minute').click();
  await title(page, 'Count again');
  await expect(page.locator('.beside video')).toBeVisible();
  await inspect(page, 'second minute');
});

// A machine that stands still for a moment fails this as well, so it may try again.
test.describe(() => {
  test.describe.configure({ retries: 2 });
  test('a minute is on the screen as soon as it starts', async () => {
    app = await open({ speed: 6 });
    const { page } = app;
    await sitDown(page, 'yourself');
    const start = button(page, 'Start the minute');
    await expect(start).toBeEnabled();
    // Late by a second, and the learner has missed a breath that counts.
    const { late, stuck } = await start.evaluate(async (element: HTMLElement) => {
      const pauses: number[] = [];
      new PerformanceObserver((list) => {
        for (const { duration } of list.getEntries()) pauses.push(duration);
      }).observe({ entryTypes: ['longtask'] });
      const frame = () => new Promise(requestAnimationFrame);
      const pressed = performance.now();
      element.click();
      while (document.querySelector('h1')?.textContent !== 'Count in your head') await frame();
      await frame();
      const late = performance.now() - pressed;
      await new Promise((resolve) => setTimeout(resolve, 3000));
      return { late, stuck: Math.max(0, ...pauses) };
    });
    console.log(`On the screen after ${late.toFixed(0)} ms, longest pause ${stuck.toFixed(0)} ms`);
    expect(late).toBeLessThan(500);
    expect(stuck).toBeLessThan(500);
  });
});

test('one minute on your own, with nothing kept', async () => {
  app = await open({ speed: 4 });
  const { page, folder } = app;
  await sitDown(page, 'yourself');
  await expect(page.getByText("The red line is somebody's real breathing")).toBeVisible();
  await expect(button(page, 'Start the minute')).toBeEnabled();
  const line = () => page.locator('.dial-wave').getAttribute('d');
  const before = await line();
  await expect.poll(line).not.toBe(before);
  await inspect(page, 'check on your own');
  await button(page, 'Start the minute').click();
  await title(page, 'Count in your head');
  await expect(page.locator('.dial-wave')).toHaveCount(0);
  await button(page, 'I lost count').click();
  await title(page, 'You lost count');
  await expect(
    page.getByText(/The camera got \d+\. Watch it back and count along with the marks/),
  ).toBeVisible();
  await inspect(page, 'result on your own');
  await button(page, 'Watch it back').click();
  await title(page, 'Watch it back');
  await page.keyboard.press('Escape');
  await title(page, 'You lost count');
  await page.keyboard.press('Escape');
  await title(page, 'Keep the numbers?');
  await button(page, "Don't keep").click();
  await title(page, 'Another go?');
  expect(files(folder).some((file) => file.endsWith('kept-counts.json'))).toBe(false);

  // The next go starts from nothing: the card first, and the camera only after a yes.
  await button(page, 'Count again').click();
  await title(page, "You'll be on camera for about two minutes");
  await expect(page.getByText(/Measuring|Camera off/)).toHaveCount(0);
  await button(page, "I'm 18 or over and I agree").click();
  await button(page, 'Start the minute').click();
  await page.getByLabel('Your count').fill('18');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { level: 1, name: 'No answer this time' })).toHaveCount(0);
  await expect(button(page, 'Watch it back')).toBeEnabled();
  await expect(page.locator('.dial-mark').nth(14)).toBeVisible();
});

test('someone without a key can look around first, and come back', async () => {
  app = await open({ demo: false });
  const { page } = app;
  const label = page.getByText('No camera, and nothing is sent.');
  await button(page, 'On your own').click();
  await title(page, 'Add your Presage key');
  await expect(label).toHaveCount(0);
  await button(page, 'Try the demo').click();
  await title(page, 'One minute on your own');
  await button(page, "I'm ready").click();
  await button(page, "I'm 18 or over and I agree").click();
  await expect(label).toHaveText(/^Demo\. A drawing and a real, recorded SmartSpectra signal\./);
  await button(page, 'Start the minute').click();
  // This one runs in real time, and nobody has to sit through all of it.
  await inspect(page, 'a minute of the demo');
  await button(page, 'Skip to the end').click();
  await expect(page.getByText('You skipped the end, so any number will do.')).toBeVisible();
  await page.getByLabel('Your count').fill('16');
  await inspect(page, 'count after skipping');
  await page.keyboard.press('Enter');
  await expect(page.locator('.dial-mark').nth(14)).toBeVisible();
  await button(page, 'Watch it back').click();
  // There's no video of it, but the person is a drawing. It breathes along with the line.
  await expect(page.locator('.dial-wave')).toBeVisible();
  const drawn = () => page.locator('canvas.dial-picture').evaluate((c: HTMLCanvasElement) => c.toDataURL());
  const before = await drawn();
  await expect.poll(drawn).not.toBe(before);
  await button(page, 'Finish').click();
  await button(page, 'Keep').click();
  await button(page, 'Home').click();

  // Nobody may take a drawing's count for a real one later.
  const count = page.getByRole('heading', { name: 'on your own, demo' });
  await expect(count).toBeVisible();
  await expect(label).toBeVisible();
  await inspect(page, 'home in the demo');
  await button(page, 'Settings').click();
  await button(page, 'Add a key').click();
  await title(page, 'Add your Presage key');
  await expect(label).toBeVisible();
  await inspect(page, 'key in the demo');
  await button(page, 'Back').click();
  await button(page, 'Back').click();
  await button(page, 'Leave the demo').click();
  await expect(label).toHaveCount(0);
  await expect(count).toBeVisible();
  await inspect(page, 'home after the demo');
  await button(page, 'On your own').click();
  await title(page, 'Add your Presage key');
  await button(page, 'Back').click();
  await button(page, 'Try the demo').click();
  await expect(label).toBeVisible();
  await title(page, "Count someone's breathing");
});

test('watches each minute back from its start, also when the ends of both were skipped', async () => {
  app = await open({ speed: 3 });
  const { page } = app;
  await sitDown(page);
  for (const [begin, number] of [
    ['Fingers in place', '16'],
    ['Start the second minute', '18'],
  ] as const) {
    await button(page, begin).click();
    await button(page, 'Skip to the end').click();
    await page.getByLabel('Your count').fill(number);
    await page.keyboard.press('Enter');
  }
  await button(page, 'Watch it back').click();
  const second = page.getByRole('slider', { name: 'Second' });
  await second.fill('60');
  await expect(button(page, 'Play again')).toBeVisible();
  await button(page, 'Told first').click();
  await expect(button(page, 'Pause')).toBeVisible();
  expect(Number(await second.inputValue())).toBeLessThan(10);
});

test("says so when the numbers can't be kept", async () => {
  app = await open();
  const { page, folder } = app;
  await sitDown(page, 'yourself');
  await button(page, 'Start the minute').click();
  await page.getByLabel('Your count').fill('16');
  await page.keyboard.press('Enter');
  await button(page, 'Finish').click();
  // A folder stands where the file should go, which is as good as a full disk.
  fs.mkdirSync(path.join(folder, 'kept-counts.json.new'));
  await button(page, 'Keep').click();
  await expect(page.getByRole('alert')).toHaveText(
    "That didn't work, so nothing was kept. The disk may be full.",
  );
  await inspect(page, 'not kept');
  await button(page, "Don't keep").click();
  await expect(page.getByText('Nothing was kept.')).toBeVisible();
  await button(page, 'Home').click();
  await title(page, "Count someone's breathing");
  await expect(page.getByText(/Not told when|camera \d+/)).toHaveCount(0);
});

test("says so when the numbers can't be deleted", async () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'within-two-'));
  const kept = [{ day: '2026-12-23', kind: 'yourself', minutes: [{ yours: 16, camera: 17 }] }];
  fs.writeFileSync(path.join(folder, 'kept-counts.json'), JSON.stringify(kept));
  // Can't be deleted like a file, as if another program had hold of it.
  const stuck = path.join(folder, 'kept-counts.json.new');
  fs.mkdirSync(stuck);
  app = await open({ folder });
  const { page } = app;
  await button(page, 'Settings').click();
  await button(page, 'Delete all counts').click();
  await expect(page.getByRole('alert')).toHaveText(
    "That didn't work. Another program may be using the file, so try again in a moment.",
  );
  await expect(page.getByText(/You 16, camera 17/)).toBeVisible();
  await inspect(page, 'not deleted');
  fs.rmdirSync(stuck);
  await button(page, 'Delete all counts').click();
  await expect(page.getByText('None kept.')).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
  expect(files(folder).filter((file) => file.includes('kept-counts'))).toEqual([]);
});

test('Back and Esc lead to the screen before', async () => {
  app = await open();
  const { page } = app;
  const back = () => button(page, 'Back').click();
  const esc = () => page.keyboard.press('Escape');
  await button(page, 'Settings').click();
  await button(page, 'Add a key').click();
  await button(page, 'terms and privacy notice').click();
  await title(page, 'Terms and privacy');
  await back();
  await title(page, 'Add your Presage key');
  await esc();
  await title(page, 'Settings');
  await button(page, 'Terms and privacy').click();
  await esc();
  await title(page, 'Settings');
  await back();
  await title(page, "Count someone's breathing");
  await button(page, 'On your own').click();
  await esc();
  await title(page, "Count someone's breathing");
  // The first screen is as far back as it goes.
  await esc();
  await title(page, "Count someone's breathing");
});

test('a double click answers one question, not the next one too', async () => {
  app = await open();
  const { page } = app;
  await button(page, 'Count someone').click();
  // The card's buttons are put under the pointer, whatever the size of the window.
  await page.evaluate(() => {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(
      '.agree .buttons { position: fixed; inset: 0; z-index: 9 } .agree .button { height: 100% }',
    );
    document.adoptedStyleSheets = [sheet];
  });
  await button(page, 'Call them over').dblclick();
  await title(page, "You'll be on camera for about four minutes");
  await page.waitForTimeout(300);
  await title(page, "You'll be on camera for about four minutes");
  await button(page, "I'm 18 or over and I agree").click();

  // Quick presses on the same screen all count.
  await button(page, 'Fingers in place').click();
  await title(page, 'What did you get?');
  await button(page, 'One more').click({ clickCount: 4 });
  await expect(page.getByLabel('Your count')).toHaveValue('4');
});

test('works from the keyboard alone, and nobody agrees by leaning on the space bar', async () => {
  app = await open();
  const { page } = app;
  const tabTo = async (name: string) => {
    for (let i = 0; i < 12; i++) {
      if (await button(page, name).evaluate((element) => element === document.activeElement)) return;
      await page.keyboard.press('Tab');
    }
    throw new Error(`Tab never reached "${name}"`);
  };
  await tabTo('Count someone');
  await page.keyboard.press('Enter');
  await tabTo('Call them over');
  await page.keyboard.press('Enter');
  await tabTo("I'm 18 or over and I agree");
  await page.keyboard.press('Space');
  await title(page, "You'll be on camera for about four minutes");
  await page.keyboard.press('Enter');

  await title(page, 'Fingers on the wrist');
  await page.keyboard.press('Space');
  await title(page, 'What did you get?');
  await page.keyboard.type('17');
  await page.keyboard.press('Enter');
  await title(page, 'Now say it');
  await expect(button(page, 'Start the second minute')).toBeEnabled();
  await page.keyboard.press('Space');
  await title(page, 'What did you get?');
  await page.keyboard.press('Escape');
  await title(page, 'Stopped');
});

test('stops at every step, and says what happens to the numbers', async () => {
  app = await open({ speed: 25 });
  const { page } = app;
  const steps: [string | RegExp, () => Promise<unknown>][] = [
    // It may have found the signal by the time a slow computer looks.
    [/^(Getting a clear picture|Fingers on the wrist)$/, async () => {}],
    ['What did you get?', () => button(page, 'Fingers in place').click()],
    [
      'Now say it',
      async () => {
        await button(page, 'Fingers in place').click();
        await page.getByLabel('Your count').fill('16');
        await button(page, 'Next').click();
      },
    ],
  ];
  for (const [at, reach] of steps) {
    await sitDown(page);
    await reach();
    await title(page, at);
    await button(page, 'Stop').click();
    await title(page, 'Stopped');
    await expect(page.getByText('The video is gone and nothing is kept.')).toBeVisible();
    await expect(page.locator('video')).toHaveCount(0);
    await button(page, 'Home').click();
  }
  // In the middle of a minute too.
  await sitDown(page);
  await button(page, 'Fingers in place').click();
  await button(page, 'Stop').click();
  await title(page, 'Stopped');
  await button(page, 'Home').click();
  await inspect(page, 'home');
});

test('shows all of the terms from the card, and comes back to it', async () => {
  app = await open();
  const { page } = app;
  await button(page, 'Count someone').click();
  await button(page, 'Call them over').click();
  for (const back of [() => page.keyboard.press('Escape'), () => button(page, 'Back to the card').click()]) {
    await button(page, 'All of it in detail').click();
    await title(page, 'Terms and privacy');
    await expect(page.getByText('up to 60 days after it closes')).toBeVisible();
    await inspect(page, 'terms from the card');
    await back();
    await title(page, "You'll be on camera for about four minutes");
  }
  // On the card itself, Esc means no.
  await page.keyboard.press('Escape');
  await title(page, "That's fine");
});

test('takes no for an answer', async () => {
  app = await open();
  const { page } = app;
  await button(page, 'Count someone').click();
  await button(page, 'Call them over').click();
  await button(page, 'No thanks').click();
  await title(page, "That's fine");
  await expect(page.getByText('Nothing was recorded.')).toBeVisible();
  await inspect(page, 'declined');
});

test('gives no answer when the camera is unsure', async () => {
  app = await open({ scene: 'unsure' });
  const { page } = app;
  await sitDown(page);
  await expect(button(page, 'Fingers in place')).toBeDisabled();
  await expect(button(page, 'Carry on anyway')).toBeEnabled();
  await expect(page.getByText('you may not get an answer')).toBeVisible();
  await button(page, 'Carry on anyway').click();
  // The quiet screen first, so that the picture doesn't go away just when the minute starts.
  await title(page, 'Fingers on the wrist');
  await button(page, 'Fingers in place').click();
  await page.getByLabel('Your count').fill('16');
  await button(page, 'Next').click();
  await button(page, 'Carry on anyway').click();
  await page.getByLabel('Your count').fill('16');
  await button(page, 'See how you did').click();
  await title(page, 'No comparison this time');
  await expect(page.getByText('No answer', { exact: true })).toHaveCount(2);
  await inspect(page, 'result without an answer');
  await button(page, 'Watch it back').click();
  await expect(page.getByText('This minute has no answer, so nothing is marked.')).toBeVisible();
  await expect(page.locator('.dial-wave')).toBeVisible();
  await expect(page.locator('.dial-mark')).toHaveCount(0);
  await inspect(page, 'replay without an answer');
});

test('starts a minute again when they leave the picture', async () => {
  app = await open({ scene: 'leaves', speed: 2 });
  const { page } = app;
  await sitDown(page);
  await button(page, 'Fingers in place').click();
  await expect(page.getByText("They left the picture. Try again when they're back in it.")).toBeVisible();
  await inspect(page, 'left the picture');

  // Once they're back it still says so, through the minute that replaces the lost one.
  const again = page.getByText(
    'They left the picture, so once more: sit still, no talking, until the chimes.',
  );
  await expect(again).toBeVisible();
  await inspect(page, 'back in the picture');
  const before = await page.innerText('main');
  await button(page, 'Fingers in place').click();
  await expect(button(page, 'Fingers in place')).toHaveAttribute('aria-pressed', 'true');
  expect((await page.innerText('main')).replace('Skip to the end', '').trim()).toBe(before.trim());
  await title(page, 'What did you get?');
});

const TROUBLE = [
  ['no camera', 'No camera found', 'Try again'],
  ['camera busy', 'The camera is in use', 'Try again'],
  ['camera blocked', 'The camera is blocked', 'Open camera settings'],
  ['key refused', "Presage didn't accept the key", 'Change the key'],
  ['no credit', 'No Presage credits left', 'Open Presage'],
  ['offline', "Can't reach Presage", 'Try again'],
  ['stuck', 'The camera software stopped', 'Try again'],
] as const;
for (const [scene, heading, way] of TROUBLE) {
  test(`says what to do: ${scene}`, async () => {
    app = await open({ scene: scene.replace(' ', '-') });
    const { page } = app;
    await sitDown(page);
    await title(page, heading);
    await expect(button(page, way)).toBeVisible();
    await expect(page.getByText('Camera off')).toBeVisible();
    await inspect(page, scene);
    expect(await page.innerText('body')).not.toMatch(GIVES_AWAY);
    if (scene === 'key refused') {
      await button(page, way).click();
      await title(page, 'Add your Presage key');
      await inspect(page, 'key');
    } else {
      await button(page, 'Stop').click();
      await title(page, 'Stopped');
    }
  });
}

async function crash(page: Page) {
  const devtools = await page.context().newCDPSession(page);
  devtools.send('Page.crash').catch(() => {});
  await page.waitForEvent('crash');
}

test('starts again when the page crashes, instead of leaving a dead window', async () => {
  app = await open();
  await sitDown(app.page);
  await crash(app.page);
  const page = await app.look();
  await title(page, "Count someone's breathing");
  await sitDown(page);
  await expect(button(page, 'Fingers in place')).toBeEnabled();
});

/** How many times the program asked the system to keep the display on. It is Node inside, and answers a debugger. */
async function displayHeld(): Promise<unknown> {
  const [, address = ''] = app.output().match(/Debugger listening on (ws:\S+)/) ?? [];
  const debug = new WebSocket(address);
  await once(debug, 'open');
  const expression =
    "[...Array(99).keys()].filter((id) => require('electron').powerSaveBlocker.isStarted(id)).length";
  const params = { expression, includeCommandLineAPI: true };
  debug.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params }));
  const [{ data }] = await once(debug, 'message');
  debug.close();
  return JSON.parse(data).result.result.value;
}

test('keeps the display on during a session, and no longer', async () => {
  test.skip(Boolean(process.env.WITHIN_TWO_APP), 'The installed app never answers a debugger');
  app = await open({ switches: ['--inspect=0'] });
  expect(await displayHeld()).toBe(0);
  await sitDown(app.page);
  await expect.poll(displayHeld).toBe(1);
  await button(app.page, 'Stop').click();
  await title(app.page, 'Stopped');
  await expect.poll(displayHeld).toBe(0);

  await button(app.page, 'Home').click();
  await sitDown(app.page);
  await expect.poll(displayHeld).toBe(1);
  await crash(app.page);
  await title(await app.look(), "Count someone's breathing");
  await expect.poll(displayHeld).toBe(0);
});

test('the demo talks to nobody', async () => {
  const log = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'within-two-network-')), 'log.json');
  app = await open({ switches: [`--log-net-log=${log}`] });
  const { page, child } = app;
  await sitDown(page, 'yourself');
  await button(page, 'Start the minute').click();
  await title(page, 'What did you get?');
  // Even a page that tried couldn't reach anything.
  const reached = await page.evaluate(() =>
    fetch('https://example.com/').then(
      () => true,
      () => false,
    ),
  );
  expect(reached).toBe(false);
  await page.waitForTimeout(2000);
  // The log is only whole once the app has closed by itself.
  const closed = once(child, 'exit');
  await page.close();
  await closed;
  expect(asked(log)).toEqual([]);
});
