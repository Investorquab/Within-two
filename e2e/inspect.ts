import fs from 'node:fs';
import { createRequire } from 'node:module';
import { expect, type Page } from '@playwright/test';

const axe = fs.readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');

/** From the smallest window the app allows, without its frame, to the whole of a big screen. */
const WINDOWS = [
  { width: 944, height: 521 },
  { width: 1008, height: 681 },
  { width: 1100, height: 641 },
  { width: 1280, height: 656 },
  { width: 1366, height: 690 },
  { width: 1536, height: 784 },
  { width: 1920, height: 1040 },
];

/** Checks that a screen reader can read it, and that there is enough contrast for everyone else. */
export async function accessible(page: Page, name: string) {
  // Something halfway through fading in has less contrast than it will have.
  await page.evaluate(() => Promise.allSettled(document.getAnimations().map(({ finished }) => finished)));
  await page.evaluate(axe);
  const problems = await page.evaluate(async () => {
    const { violations } = await (
      window as unknown as {
        axe: { run(): Promise<{ violations: { id: string; nodes: { html: string }[] }[] }> };
      }
    ).axe.run();
    return violations.map(
      ({ id, nodes }) => `${id}: ${nodes.map(({ html }) => html.slice(0, 120)).join(' | ')}`,
    );
  });
  expect(problems, `accessibility of "${name}"`).toEqual([]);
}

/** The name of everything a page has left behind in the browser. */
export const remembered = (page: Page) =>
  page.evaluate(async () => [
    ...document.cookie.split('; ').filter(Boolean),
    ...Object.keys(localStorage),
    ...Object.keys(sessionStorage),
    ...(await indexedDB.databases()).map(({ name }) => name),
    ...(await caches.keys()),
  ]);

/** Checks one screen of the app: accessible, and all of it to be seen in a window of any size. */
export async function inspect(page: Page, name: string) {
  await accessible(page, name);
  const before = await page.evaluate(() => ({ width: innerWidth, height: innerHeight }));
  for (const size of WINDOWS) {
    await page.setViewportSize(size);
    expect(await page.evaluate(faults), `"${name}" at ${size.width} by ${size.height}`).toEqual([]);
  }
  await page.setViewportSize(before);
}

/** What a person couldn't see or read. Runs in the page. */
function faults(): string[] {
  const all = (selector: string) => [...document.querySelectorAll(selector)];
  const about = (what: string) => (element: Element) =>
    `${what}: ${element.tagName} "${element.textContent?.slice(0, 40)}"`;

  // Pages meant for reading may scroll. Everything else has to be there at a glance.
  const outside = all('button, h1, h2, h3, p, input, select, .dial').filter((element) => {
    const { left, right, bottom, width } = element.getBoundingClientRect();
    const cut = bottom > innerHeight + 1 && !element.closest('.page:not(.page-agree)');
    return width > 0 && (left < -1 || right > innerWidth + 1 || cut);
  });

  // Words that ended up behind something else, or that the round face of the watch cuts off.
  const covered = all('button, h1, h2, h3, p, dt, dd').filter((element) => {
    const words = document.createRange();
    words.selectNodeContents(element);
    return [...words.getClientRects()].some(({ left, right, top, width, height }) =>
      [left + 1, left + width / 2, right - 1].some((x) => {
        const [front] = document.elementsFromPoint(x, top + height / 2);
        return width > 2 && front && !front.contains(element) && !element.contains(front);
      }),
    );
  });

  // Nobody should have to scroll to see what they agree to.
  const scrolls = all('.page-agree').filter(({ scrollHeight, clientHeight }) => scrollHeight > clientHeight);

  return [
    ...outside.map(about('outside')),
    ...covered.map(about('covered')),
    ...scrolls.map(about('scrolls')),
  ];
}
