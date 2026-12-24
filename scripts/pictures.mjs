// Takes the pictures on the web page and in the README from the app and the page themselves, and draws the icons.
//   npm run build && node scripts/pictures.mjs      (on a server: xvfb-run -a node scripts/pictures.mjs)
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { _electron, chromium } from '@playwright/test';
import { serve } from './serve.ts';

const root = path.resolve(import.meta.dirname, '..');
const pictures = `${root}/apps/web/public/pictures`;
const screenshots = `${root}/docs/screenshots`;
const linux = process.platform === 'linux' ? ['--no-sandbox', '--disable-gpu'] : [];
const { CHROMIUM: executablePath } = process.env;
const browser = await chromium.launch({ executablePath });

/** Shrinks a screenshot by saving it as WebP, which Playwright can't do itself. */
async function webp(png, file, width) {
  const page = await browser.newPage();
  const data = await page.evaluate(
    async ([source, width]) => {
      const image = await createImageBitmap(await (await fetch(source)).blob(), {
        ...(width && { resizeWidth: width, resizeQuality: 'high' }),
      });
      const canvas = new OffscreenCanvas(image.width, image.height);
      canvas.getContext('2d').drawImage(image, 0, 0);
      const blob = await canvas.convertToBlob({ type: 'image/webp', quality: 0.9 });
      return btoa(
        Array.from(new Uint8Array(await blob.arrayBuffer()), (b) => String.fromCharCode(b)).join(''),
      );
    },
    [`data:image/png;base64,${png.toString('base64')}`, width],
  );
  fs.writeFileSync(file, Buffer.from(data, 'base64'));
  await page.close();
}

/** Starts the app's demo, with its clock running faster than usual. */
async function demo(speed) {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'within-two-'));
  const app = await _electron.launch({
    executablePath: createRequire(import.meta.url)('electron'),
    args: [
      `${root}/apps/desktop`,
      '--demo',
      '--force-device-scale-factor=2',
      `--user-data-dir=${profile}`,
      ...linux,
    ],
    env: { ...process.env, WITHIN_TWO_SPEED: String(speed) },
  });
  const page = await app.firstWindow();
  await page.setViewportSize({ width: 1360, height: 800 });
  const press = (name) => page.getByRole('button', { name, exact: true }).click();
  const count = async (number) => {
    await page.getByLabel('Your count').fill(number);
    await page.keyboard.press('Enter');
  };
  const close = async () => {
    await app.close();
    fs.rmSync(profile, { recursive: true, force: true });
  };
  return { page, press, count, close };
}

/** Goes through the demo to the result, and photographs it. */
async function result() {
  const { page, press, count, close } = await demo(40);
  await press('Count someone');
  await press('Call them over');
  await press("I'm 18 or over and I agree");
  await press('Fingers in place');
  await count('16');
  await press('Start the second minute');
  await count('18');
  await page.getByRole('button', { name: 'Watch it back' }).and(page.locator(':enabled')).waitFor();
  await page.waitForTimeout(700);
  // Now and then the shortcut works, and then the picture wouldn't show what's wrong with it.
  const usual = await page.getByText('depending on when you started').isVisible();
  if (usual) await webp(await page.screenshot(), `${pictures}/result.webp`);
  await close();
  if (!usual) await result();
}

const shoot = async (page, name) => webp(await page.screenshot(), `${screenshots}/${name}.webp`, 1360);

/** The other steps of a session, for the README. Slower, so the minute can be caught while it runs. */
async function steps() {
  const { page, press, count, close } = await demo(12);
  const title = (name) => page.getByRole('heading', { level: 1, name }).waitFor();
  await press('Count someone');
  await press('Call them over');
  await title("You'll be on camera");
  await shoot(page, 'agree');
  await press("I'm 18 or over and I agree");
  await press('Fingers in place');
  await title('Fingers on the wrist');
  await page.waitForTimeout(1900);
  await shoot(page, 'first-minute');
  await count('16');
  await title('Now say it');
  await shoot(page, 'tell');
  await press('Start the second minute');
  await count('14');
  await press('Watch it back');
  await page.getByRole('button', { name: 'Play again' }).waitFor();
  await shoot(page, 'watch-it-back');
  await close();
}

/** The signal as it comes in, which only somebody on their own gets to see. */
async function live() {
  const { page, press, close } = await demo(12);
  await press('On your own');
  await press("I'm ready");
  await press("I'm 18 or over and I agree");
  await page.getByRole('heading', { level: 1, name: 'Ready when you are' }).waitFor();
  await page.waitForTimeout(1300);
  await shoot(page, 'live');
  await close();
}

/** The first screen of the page, at the size other sites use for a link's picture. */
async function card() {
  const site = await serve(`${root}/apps/web/dist`);
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  await page.goto(site.address);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${pictures}/card.png` });
  await site.close();
}

/** The watch face with the logo on it. Small ones have thicker lines and no seconds. */
function face(size) {
  const small = size <= 32;
  const seconds = Array.from({ length: small ? 0 : 12 }, (_, i) => {
    const width = size <= 64 ? 12 : 8;
    return `<path d="M0,-${i % 3 ? 218 : 212}V-228" transform="rotate(${i * 30})" stroke="#10213f" stroke-width="${width}"/>`;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-256 -256 512 512"><title>Within Two</title><circle r="246" fill="#fff" stroke="#10213f" stroke-width="${small ? 20 : 18}"/>${seconds}<g transform="translate(${small ? '-160 -160) scale(5' : '-134 -134) scale(4.2'})" fill="none" stroke-width="${small ? 9 : 7}"><path d="M9 10v44M55 10v44" stroke="#10213f"/><path d="M17 50c8 0 7-34 15-34s7 34 15 34" stroke="#d92d20" stroke-linecap="round"/></g></svg>`;
}

async function draw(size, background) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  const inset = background ? size * 0.08 : 0;
  await page.setContent(
    `<body style="margin:0;background:${background ?? 'transparent'}"><img style="display:block;margin:${inset}px" width="${size - 2 * inset}" src="data:image/svg+xml,${encodeURIComponent(face(size))}">`,
  );
  const png = await page.screenshot({ omitBackground: !background });
  await page.close();
  return png;
}

/** A Windows icon is a list of PNGs, one per size, behind a short header. */
async function icons() {
  fs.writeFileSync(`${root}/apps/web/public/icon.svg`, `${face(32)}\n`);
  fs.writeFileSync(`${root}/apps/web/public/icon-180.png`, await draw(180, '#a8c6e8'));
  const sizes = [16, 24, 32, 48, 64, 128, 256];
  const files = await Promise.all(sizes.map((size) => draw(size)));
  const header = Buffer.alloc(6 + 16 * sizes.length);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(sizes.length, 4);
  let at = header.length;
  files.forEach((file, i) => {
    const entry = 6 + 16 * i;
    header.writeUInt8(sizes[i] % 256, entry);
    header.writeUInt8(sizes[i] % 256, entry + 1);
    header.writeUInt16LE(1, entry + 4);
    header.writeUInt16LE(32, entry + 6);
    header.writeUInt32LE(file.length, entry + 8);
    header.writeUInt32LE(at, entry + 12);
    at += file.length;
  });
  fs.writeFileSync(`${root}/apps/desktop/build/icon.ico`, Buffer.concat([header, ...files]));
}

for (const folder of [pictures, screenshots]) fs.mkdirSync(folder, { recursive: true });
const makers = { result, steps, live, card, icons };
const wanted = process.argv.slice(2);
await Promise.all(
  Object.entries(makers).map(([name, make]) => (!wanted.length || wanted.includes(name) ? make() : null)),
);
await browser.close();
