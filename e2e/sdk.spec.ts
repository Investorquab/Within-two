import path from 'node:path';
import { expect, test } from '@playwright/test';
import { inspect } from './inspect.ts';
import { button, files, holding, type Opened, open, sitDown, title } from './open.ts';

/** Shaped like a key, and nobody's. */
const MADE_UP = 'within-two-test-key-that-belongs-to-nobody';

let app: Opened;
test.afterEach(async () => app?.close());

const withFakeCamera = () => open({ demo: false, switches: ['--use-fake-device-for-media-stream'] });

test('loads the SmartSpectra SDK and asks for a key before anyone sits down', async () => {
  app = await withFakeCamera();
  const { page } = app;
  await expect(page.getByText('Demo.')).toHaveCount(0);
  const about = await page.evaluate(() => window.withinTwo.getAbout());
  expect(about).toMatchObject({ demo: false, speed: 1, sdkProblem: null });
  await button(page, 'Count someone').click();
  await title(page, 'Add your Presage key');
  await inspect(page, 'key');
  await page.getByLabel('Paste it here.').fill('two words');
  await button(page, 'Save key').click();
  await expect(page.getByText("That doesn't look like a key.")).toBeVisible();
  expect(await page.evaluate(() => window.withinTwo.hasKey())).toBe(false);
});

test("says what to do when Presage's library can't start", async () => {
  test.skip(Boolean(process.env.WITHIN_TWO_APP), 'The installed app always uses the library beside it');
  const nowhere = path.resolve('nowhere/smartspectra_capi.library');
  app = await open({ demo: false, env: { SMARTSPECTRA_CAPI_PATH: nowhere } });
  const { page } = app;
  await title(page, "The camera software can't start");
  await expect(button(page, 'Count someone')).toHaveCount(0);
  await expect(page.getByText(nowhere)).toBeVisible();
  await inspect(page, 'no library');
});

test('sends the picture to the real SDK, and says so when Presage turns the key down @online', async () => {
  app = await withFakeCamera();
  const { page, folder, temporary } = app;
  await button(page, 'Count someone').click();
  await page.getByLabel('Paste it here.').fill(MADE_UP);
  await button(page, 'Save key').click();
  // Where the system can't encrypt, the app says the key wasn't saved and waits to be told to carry on.
  await button(page, 'Carry on').or(button(page, 'Call them over')).waitFor();
  if (await button(page, 'Carry on').isVisible()) await button(page, 'Carry on').click();
  await button(page, 'Call them over').click();
  await button(page, "I'm 18 or over and I agree").click();
  await expect(page.locator('video')).toBeVisible();

  // Behind some networks Presage can't be reached at all. Both answers come from the SDK itself.
  const answer = page.getByRole('alert').getByRole('heading');
  await expect(answer).toHaveText(
    process.env.WITHIN_TWO_ONLINE ? "Presage didn't accept the key" : /Presage/,
    {
      timeout: 45_000,
    },
  );
  // Nothing is measured any more, so nobody is on camera.
  await expect(page.locator('video')).toHaveCount(0);
  await expect(page.getByText('Camera off')).toBeVisible();
  await button(page, 'Stop').click();
  await title(page, 'Stopped');
  await expect(page.getByText(/Numbers already sent stay with Presage/)).toBeVisible();

  // The key is never in the clear, on disk or in anything the app prints.
  expect(holding(folder, MADE_UP)).toEqual([]);
  expect(app.output()).not.toContain(MADE_UP);

  await button(page, 'Home').click();
  await button(page, 'Settings').click();
  await button(page, 'Forget the key').click();
  await expect(page.getByText('No key yet.')).toBeVisible();
  expect(files(folder).some((file) => file.endsWith('presage-key'))).toBe(false);
  await app.close();
  expect(holding(folder, MADE_UP)).toEqual([]);
  // Presage's library would name its log files after the computer and the person using it.
  expect(files(temporary).filter((file) => /smartspectra/i.test(file))).toEqual([]);
});

test('keeps the page away from the key, the system and the web', async () => {
  app = await withFakeCamera();
  const { page } = app;
  await page.evaluate((key) => window.withinTwo.saveKey(key), MADE_UP);
  const seen = await page.evaluate(async () => {
    const attempt = async (what: () => unknown) => {
      try {
        return await what();
      } catch (error) {
        return `refused: ${(error as Error).name}`;
      }
    };
    return {
      has: await window.withinTwo.hasKey(),
      offered: Object.keys(window.withinTwo).sort(),
      node: ['require', 'process', 'module'].filter((name) => name in window),
      sound: await attempt(() => navigator.mediaDevices.getUserMedia({ audio: true })),
      web: await attempt(() => fetch('https://example.com/')),
      window: window.open('https://example.com/'),
      place: await attempt(() => window.withinTwo.open('file:///etc/passwd' as never)),
    };
  });
  expect(seen).toEqual({
    has: true,
    offered: [
      'forgetKept',
      'forgetKey',
      'getAbout',
      'hasKey',
      'keep',
      'kept',
      'open',
      'saveKey',
      'stayAwake',
    ],
    node: [],
    sound: 'refused: NotAllowedError',
    web: 'refused: TypeError',
    window: null,
    place: undefined,
  });
  await page.evaluate(() => {
    location.href = 'https://example.com/';
  });
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => `${location.href} ${document.querySelector('h1')?.textContent}`)).toBe(
    "app://within-two/index.html Count someone's breathing",
  );
});

test('sits down with a fake camera, and turns it off again on Stop', async () => {
  app = await withFakeCamera();
  const { page } = app;
  await page.evaluate((key) => window.withinTwo.saveKey(key), MADE_UP);
  await page.reload();
  await page.evaluate(() => {
    // Remember every camera the page is given, to ask about it afterwards.
    const { mediaDevices } = navigator;
    const ask = mediaDevices.getUserMedia.bind(mediaDevices);
    const given: { track: MediaStreamTrack; first: string }[] = [];
    Object.assign(window, { given });
    mediaDevices.getUserMedia = async (wanted) => {
      const stream = await ask(wanted);
      given.push(...stream.getTracks().map((track) => ({ track, first: track.readyState })));
      return stream;
    };
  });
  const cameras = () =>
    page.evaluate(() =>
      (window as unknown as { given: { track: MediaStreamTrack; first: string }[] }).given.map(
        ({ track, first }) => `${track.kind} ${first}, now ${track.readyState}`,
      ),
    );
  await sitDown(page);
  // Not "still live": Presage may turn down the made-up key at once, and that turns it off as well.
  await expect.poll(cameras).toHaveLength(1);
  await page.keyboard.press('Escape');
  await title(page, 'Stopped');
  expect(await cameras()).toEqual(['video live, now ended']);

  // Straight out again, before the camera has had time to come on.
  await button(page, 'Home').click();
  await sitDown(page);
  await page.keyboard.press('Escape');
  await title(page, 'Stopped');
  await page.waitForTimeout(1500);
  expect((await cameras()).filter((camera) => !camera.endsWith('now ended'))).toEqual([]);
});
