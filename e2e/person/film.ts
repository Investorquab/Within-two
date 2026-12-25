// A test person for the camera. The picture is computer-made and shows nobody. This makes the chest rise
// and fall as often as it's told, so a test knows the right answer before the app does.
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';
import { LAUNCH } from '../browser.ts';

/** Chromium plays a file of JPEG pictures as a camera, at this speed, again and again. */
export const FPS = 30;
/** GitHub's machine has two cores, and can't measure a larger picture 30 times a second next to all the rest. */
const WIDTH = 960;
/** Every round takes half a minute, so any minute of it has twice as many breaths, wherever it begins. */
const ROUND = 30;
/** How long each breath of a round takes, in seconds. Nobody breathes like a metronome. */
export const BREATHS = {
  16: [3.6, 3.9, 3.5, 4.1, 3.7, 3.4, 4.0, 3.8],
  14: [4.2, 4.5, 4.1, 4.4, 4.0, 4.6, 4.2],
};
export type PerMinute = keyof typeof BREATHS;

/** How full the chest is at a moment, from 0 to 1. Breathing in is quicker than breathing out. */
export function chest(perMinute: PerMinute, at: number): number {
  let begun = at % ROUND;
  let long = 0;
  for (long of BREATHS[perMinute]) {
    if (begun < long) break;
    begun -= long;
  }
  const part = begun / long;
  if (part < 0.4) return (1 - Math.cos((Math.PI * part) / 0.4)) / 2;
  return part < 0.92 ? (1 + Math.cos((Math.PI * (part - 0.4)) / 0.52)) / 2 : 0;
}

/** Writes a film for Chromium's pretend camera: so many breaths a minute, for so many seconds, then the next part. */
export async function film(file: string, parts: { perMinute: PerMinute; seconds: number }[]) {
  const browser = await chromium.launch(LAUNCH);
  const page = await browser.newPage();
  await page.evaluate(prepare, { source: picture(), filmed: WIDTH });
  const rounds = new Map<PerMinute, Buffer>();
  const out = fs.openSync(file, 'w');
  for (const { perMinute, seconds } of parts) {
    if (seconds % ROUND) throw new Error(`${seconds} seconds isn't a whole number of rounds`);
    const round = rounds.get(perMinute) ?? (await draw(perMinute));
    rounds.set(perMinute, round);
    for (let i = 0; i < seconds / ROUND; i++) fs.writeSync(out, round);
  }
  fs.closeSync(out);
  await browser.close();

  async function draw(perMinute: PerMinute): Promise<Buffer> {
    const heights = Array.from({ length: ROUND * FPS }, (_, i) => chest(perMinute, i / FPS));
    const pieces: Buffer[] = [];
    for (let i = 0; i < heights.length; i += FPS) {
      const second = await page.evaluate(
        ([heights, from]) => (window as unknown as Painter).paint(heights, from),
        [heights.slice(i, i + FPS), i] as const,
      );
      pieces.push(Buffer.from(second, 'base64'));
    }
    return Buffer.concat(pieces);
  }
}

const picture = () =>
  `data:image/jpeg;base64,${fs.readFileSync(path.join(import.meta.dirname, 'person.jpg'), 'base64')}`;

interface Painter {
  paint: (heights: number[], from: number) => Promise<string>;
}

/** Runs inside the page. Bends the picture where the chest is and leaves the face and the room alone. */
async function prepare({ source, filmed }: { source: string; filmed: number }) {
  const image = await createImageBitmap(await (await fetch(source)).blob());
  const { width, height } = image;
  const canvas = new OffscreenCanvas(width, height);
  const pen = canvas.getContext('2d', { willReadFrequently: true }) as OffscreenCanvasRenderingContext2D;
  pen.drawImage(image, 0, 0);
  const still = pen.getImageData(0, 0, width, height).data;
  const small = new OffscreenCanvas(filmed, Math.round((filmed * height) / width));
  const copy = small.getContext('2d') as OffscreenCanvasRenderingContext2D;
  const ease = (from: number, to: number, at: number) => {
    const part = Math.min(1, Math.max(0, (at - from) / (to - from)));
    return part * part * (3 - 2 * part);
  };

  // How much each spot moves. Nothing above the collar and the shoulders does, and nothing beside the arms.
  const MIDDLE = 645;
  const share = new Float32Array(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const aside = Math.abs(x - MIDDLE);
      const from = 392 - 92 * ease(80, 170, aside);
      share[y * width + x] =
        ease(from, from + 75, y) * (1 - 0.35 * ease(600, 720, y)) * (1 - ease(300, 375, aside));
    }
  }

  // The same grain a webcam has. It lies differently on every picture.
  const grain = Float32Array.from(
    { length: 1 << 18 },
    () => (Math.random() + Math.random() + Math.random() - 1.5) * 4.5,
  );
  const next = pen.createImageData(width, height);

  const bend = (chest: number, from: number) => {
    const { data } = next;
    // He sways a little, and comes back to the same place at the end of the round.
    const sway = 0.9 * Math.sin((2 * Math.PI * from) / 450) + 0.5 * Math.sin((2 * Math.PI * from) / 180);
    let speck = Math.floor(Math.random() * grain.length);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const spot = y * width + x;
        const here = share[spot] as number;
        // Up by seven pixels at most, and a little wider.
        const u = Math.min(width - 1.01, Math.max(0, x - sway - (x - MIDDLE) * 0.011 * chest * here));
        const v = Math.min(height - 1.01, y + 7 * chest * here);
        const left = Math.floor(u);
        const top = Math.floor(v);
        const right = u - left;
        const down = v - top;
        const a = (top * width + left) * 4;
        const b = a + width * 4;
        const more = grain[speck++ % grain.length] as number;
        for (let c = 0; c < 3; c++) {
          const upper = (still[a + c] as number) * (1 - right) + (still[a + 4 + c] as number) * right;
          const lower = (still[b + c] as number) * (1 - right) + (still[b + 4 + c] as number) * right;
          data[spot * 4 + c] = upper * (1 - down) + lower * down + more;
        }
        data[spot * 4 + 3] = 255;
      }
    }
    pen.putImageData(next, 0, 0);
    copy.drawImage(canvas, 0, 0, small.width, small.height);
    return small.convertToBlob({ type: 'image/jpeg', quality: 0.78 });
  };

  (window as unknown as Painter).paint = async (heights, from) => {
    // All at once, not one by one: Chrome waits up to a second with each until the page has nothing else to do.
    const pictures = await Promise.all(heights.map((chest, i) => bend(chest, from + i)));
    const bytes = new Uint8Array(await new Blob(pictures).arrayBuffer());
    let text = '';
    for (let i = 0; i < bytes.length; i += 32768)
      text += String.fromCharCode(...bytes.subarray(i, i + 32768));
    return btoa(text);
  };
}
