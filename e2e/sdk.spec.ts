import dgram from 'node:dgram';
import { once } from 'node:events';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { expect, test } from '@playwright/test';
import { inspect, remembered } from './inspect.ts';
import { button, files, holding, type Opened, open, sitDown, title } from './open.ts';

/** Shaped like a key, and nobody's. */
const MADE_UP = 'within-two-test-key-that-belongs-to-nobody';

let app: Opened;
test.afterEach(async () => app?.close());

const withFakeCamera = () => open({ demo: false, switches: ['--use-fake-device-for-media-stream'] });

test('loads the SmartSpectra SDK and asks for a key before anyone sits down', async () => {
  app = await withFakeCamera();
  const { page } = app;
  await expect(page.getByText('Demo.', { exact: true })).toHaveCount(0);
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
  // Presage can say no so fast that the picture has gone again before anyone looks. So the page takes note.
  const noted = await page.evaluateHandle(() => {
    const noted = { picture: false };
    const isPicture = (node: Node) =>
      node instanceof Element && (node.matches('video') || Boolean(node.querySelector('video')));
    new MutationObserver((changes) => {
      noted.picture ||= changes.some(({ addedNodes }) => [...addedNodes].some(isPicture));
    }).observe(document.body, { childList: true, subtree: true });
    return noted;
  });
  await button(page, "I'm 18 or over and I agree").click();
  await expect.poll(() => noted.evaluate(({ picture }) => picture)).toBe(true);

  // Behind some networks Presage can't be reached at all. Both answers come from the SDK itself.
  const answer = page.getByRole('alert').getByRole('heading');
  await expect(answer).toHaveText(
    process.env.WITHIN_TWO_ONLINE ? "Presage didn't accept the key" : /Presage/,
  );
  // The screen shows Presage's own words. Not even a piece of the key may be in them.
  expect(await page.innerText('body')).not.toContain(MADE_UP.slice(12, 24));
  // Nothing is measured any more, so nobody is on camera.
  await expect(page.locator('video')).toHaveCount(0);
  await expect(page.getByText('Camera off')).toBeVisible();
  await button(page, 'Stop').click();
  await title(page, 'Stopped');
  await expect(page.getByText(/Numbers already sent stay with Presage/)).toBeVisible();

  // The key is never in the clear, on disk or in anything the app prints.
  expect(holding(folder, MADE_UP)).toEqual([]);
  expect(app.output()).not.toContain(MADE_UP.slice(12, 24));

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

test('stores nothing but what the terms list', async () => {
  const listed = {
    'camera.txt': 'Which camera to use, if you picked one in Settings.',
    'kept-counts.json': 'Counts you choose to keep:',
    'presage-key': 'Your Presage key, encrypted by your operating system.',
  };
  app = await withFakeCamera();
  const { page, folder } = app;
  // Chromium's own files and folders begin with a capital letter, but for these two.
  const stored = () => {
    const small = fs.readdirSync(folder).filter((name) => /^[^A-Z]/.test(name));
    return small.filter((name) => !['blob_storage', 'lockfile'].includes(name)).sort();
  };
  expect(stored()).toEqual([]);
  await button(page, 'Settings').click();
  await page.getByLabel('Camera', { exact: true }).selectOption({ index: 1 });
  const key = await page.evaluate(async (key) => {
    await window.withinTwo.keep({ day: '2026-12-24', kind: 'someone', minutes: [{ yours: 16, camera: 17 }] });
    return window.withinTwo.saveKey(key);
  }, MADE_UP);
  // Where the system can't encrypt, the key isn't stored at all.
  const names = Object.keys(listed).filter((name) => name !== 'presage-key' || key === 'saved');
  await expect.poll(stored).toEqual(names);
  await button(page, 'Terms and privacy').click();
  for (const words of Object.values(listed)) await expect(page.getByText(words)).toBeVisible();
});

for (const whose of ['its own camera', 'a picked camera', 'a camera that only has 1920 by 1080'])
  test(`hands the pictures of ${whose} to the SDK @offline`, async () => {
    // Out of Presage's reach the SDK keeps trying for a while, and nothing cuts this short. A proxy that leads
    // nowhere does that, but not on Windows: there the library takes no notice of it, and the made-up key is
    // turned down after the first picture. So windows.yml takes Presage's address away and runs this again.
    const windows = process.platform === 'win32';
    test.skip(windows && Boolean(process.env.WITHIN_TWO_ONLINE), 'Presage can be reached');
    const nowhere = 'http://127.0.0.1:1';
    const switches = ['--use-fake-device-for-media-stream'];
    if (whose.includes('1920')) switches.push(`--use-file-for-fake-video-capture=${largeCamera()}`);
    app = await open({
      demo: false,
      switches,
      env: { https_proxy: nowhere, HTTPS_PROXY: nowhere },
    });
    const { page } = app;
    await page.evaluate((key) => window.withinTwo.saveKey(key), MADE_UP);
    await page.reload();
    await button(page, 'Count someone').waitFor();
    if (whose === 'a picked camera') {
      await button(page, 'Settings').click();
      await page.getByLabel('Camera', { exact: true }).selectOption({ index: 1 });
      await button(page, 'Back').click();
    }

    // The pictures go to the main process through a port that only the preload script can reach.
    const tools = await page.context().newCDPSession(page);
    const worlds: { id: number; name: string }[] = [];
    tools.on('Runtime.executionContextCreated', ({ context }) => worlds.push(context));
    await tools.send('Runtime.enable');
    const contextId = worlds.find(({ name }) => name === 'Electron Isolated Context')?.id;
    const inPreload = async (expression: string) =>
      (await tools.send('Runtime.evaluate', { contextId, expression, returnByValue: true })).result.value;
    await inPreload(`
    globalThis.pictures = [];
    const send = MessagePort.prototype.postMessage;
    MessagePort.prototype.postMessage = function (message, ...rest) {
      if (message?.kind === 'frame') {
        const colours = new Set(new Uint32Array(message.buffer, 0, 1280 * 100)).size;
        const corner = new Uint8Array(message.buffer).at(-1);
        pictures.push([message.width + ' by ' + message.height, colours > 1 ? '' : 'blank', corner ? '' : 'empty corner'].join(' ').trim());
      }
      return send.call(this, message, ...rest);
    };
  `);
    await sitDown(page);
    // A session that ends at once has sent one. A busy machine manages a few a second, a quiet one twenty.
    await expect.poll(() => inPreload('pictures.length')).toBeGreaterThan(15);
    expect(await inPreload('[...new Set(pictures)]')).toEqual(['1280 by 720']);
  });

/** A film of one picture for the pretend camera, in a size the app doesn't ask for. */
function largeCamera(): string {
  const [width, height] = [1920, 1080];
  const file = test.info().outputPath('camera.y4m');
  const light = Buffer.from(Array.from({ length: width * height }, (_, i) => 60 + (i % 120)));
  const colour = Buffer.alloc((width * height) / 2, 128);
  const head = `YUV4MPEG2 W${width} H${height} F30:1 Ip A1:1 C420jpeg\nFRAME\n`;
  fs.writeFileSync(file, Buffer.concat([Buffer.from(head), light, colour]));
  return file;
}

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
      // The SDK may start a worker of its own. That one has no way out either.
      worker: await attempt(
        () =>
          new Promise((answer) => {
            const code = `fetch('https://example.com/').catch((e) => postMessage('refused: ' + e.name))`;
            const worker = new Worker(URL.createObjectURL(new Blob([code])));
            worker.onmessage = ({ data }) => answer(data);
            worker.onerror = () => answer('never started');
          }),
      ),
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
      'pickCamera',
      'saveKey',
      'stayAwake',
    ],
    node: [],
    sound: 'refused: NotAllowedError',
    web: 'refused: TypeError',
    worker: 'refused: TypeError',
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

test("can't call anybody over WebRTC", async () => {
  // It goes around the part of the browser that blocks every other request, over UDP and over TCP.
  let calls = 0;
  const udp = dgram.createSocket('udp4').on('message', () => calls++);
  const tcp = net.createServer((caller) => {
    calls++;
    caller.on('error', () => {}).destroy();
  });
  await Promise.all([once(udp.bind(0), 'listening'), once(tcp.listen(0, '0.0.0.0'), 'listening')]);
  const here = Object.values(os.networkInterfaces())
    .flat()
    .find((one) => one?.family === 'IPv4' && !one.internal)?.address;
  const address = here ?? '127.0.0.1';
  const servers = [
    { urls: `stun:${address}:${udp.address().port}` },
    { urls: `turn:${address}:${(tcp.address() as net.AddressInfo).port}?transport=tcp` },
  ].map((server) => ({ ...server, username: 'anyone', credential: 'anything' }));
  app = await open({ env: { NO_PROXY: address, no_proxy: address } });
  const found = await app.page.evaluate(async (iceServers) => {
    const call = new RTCPeerConnection({ iceServers });
    const addresses: string[] = [];
    call.onicecandidate = ({ candidate }) => candidate && addresses.push(candidate.candidate);
    call.createDataChannel('anything');
    await call.setLocalDescription(await call.createOffer());
    await new Promise((resolve) => setTimeout(resolve, 2000));
    return addresses;
  }, servers);
  udp.close();
  tcp.close();
  expect(calls).toBe(0);
  // Not even this computer's own address, which it would hand to a page that asks.
  expect(found).toEqual([]);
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

  await button(page, 'Home').click();
  expect(await remembered(page)).toEqual([]);
});

test('ends the session when the window is closed, and only goes away after that', async () => {
  app = await withFakeCamera();
  const { page, child } = app;
  await page.evaluate((key) => window.withinTwo.saveKey(key), MADE_UP);
  await page.reload();
  await sitDown(page);
  // Presage may turn down the made-up key before anyone sees a picture.
  await page.locator('video').or(page.getByRole('alert')).first().waitFor();
  const gone = once(child, 'exit');
  await page.evaluate(() => window.close()).catch(() => {});
  // Anything but 0 is a crash.
  expect(await gone).toEqual([0, null]);
  expect(app.output()).not.toContain("SmartSpectra: didn't stop");
});

test('knows the picked camera again after a restart, though the page itself remembers nothing', async () => {
  const cameras = ['--use-fake-device-for-media-stream=device-count=2'];
  const box = () => app.page.getByLabel('Camera', { exact: true });
  const picked = () => box().evaluate((element: HTMLSelectElement) => element.selectedOptions[0]?.text);
  app = await open({ demo: false, switches: cameras });
  await button(app.page, 'Settings').click();
  await expect(box().locator('option')).toHaveCount(3);
  await box().selectOption({ index: 2 });
  const name = await picked();
  await button(app.page, 'Back').click();
  await button(app.page, 'Settings').click();
  expect(await picked()).toBe(name);
  expect(await remembered(app.page)).toEqual([]);
  await app.close();

  const { folder } = app;
  app = await open({ demo: false, switches: cameras, folder });
  await button(app.page, 'Settings').click();
  await expect.poll(picked).toBe(name);
  await app.close();

  // Unplugged since then. It says so, and doesn't quietly film with another one.
  app = await open({ demo: false, switches: ['--use-fake-device-for-media-stream=device-count=1'], folder });
  await button(app.page, 'Settings').click();
  await expect.poll(picked).toBe(`${name}, not plugged in`);
  await inspect(app.page, 'settings with a camera that is not there');
  await app.page.evaluate((key) => window.withinTwo.saveKey(key), MADE_UP);
  await app.page.reload();
  await sitDown(app.page);
  await title(app.page, 'No camera found');
  await button(app.page, 'Stop').click();
  await button(app.page, 'Home').click();
  await button(app.page, 'Settings').click();
  await box().selectOption({ index: 0 });
  await expect(box().locator('option')).toHaveCount(2);
});
