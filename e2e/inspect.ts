import fs from 'node:fs';
import { createRequire } from 'node:module';
import { expect, type Page } from '@playwright/test';

const axe = fs.readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');

/** The smallest window the app allows. */
const SMALLEST = { width: 960, height: 528 };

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

/** Checks one screen of the app: accessible, and all of it inside a small window. */
export async function inspect(page: Page, name: string) {
  await accessible(page, name);
  const before = await page.evaluate(() => ({ width: innerWidth, height: innerHeight }));
  await page.setViewportSize(SMALLEST);
  const outside = await page.evaluate(() =>
    [...document.querySelectorAll('button, h1, h2, h3, p, input, select, .dial')]
      .filter((element) => {
        const { left, right, bottom, width } = element.getBoundingClientRect();
        // Pages meant for reading may scroll. Everything else has to be there at a glance.
        const cut = bottom > innerHeight + 1 && !element.closest('.page:not(.page-agree)');
        return width > 0 && (left < -1 || right > innerWidth + 1 || cut);
      })
      .map((element) => `${element.tagName} "${element.textContent?.slice(0, 40)}"`),
  );
  await page.setViewportSize(before);
  expect(outside, `parts of "${name}" outside a small window`).toEqual([]);
}
