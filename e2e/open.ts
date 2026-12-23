import { type ChildProcess, spawn } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { type Browser, chromium, expect, type Page } from '@playwright/test';

const require = createRequire(import.meta.url);
const desktop = path.resolve(import.meta.dirname, '../apps/desktop');

export interface Opened {
  page: Page;
  /** The app's own folder, where it keeps its settings. */
  folder: string;
  /** Its folder for temporary files, empty when it starts. */
  temporary: string;
  child: ChildProcess;
  /** Everything the app printed. */
  output: () => string;
  /** The page as it is now. A page that crashed can't be used again, not even after it reloads. */
  look: () => Promise<Page>;
  close: () => Promise<void>;
}

interface Options {
  demo?: boolean;
  /** How many times faster the demo's clock runs. */
  speed?: number;
  /** What goes wrong in the demo. */
  scene?: string;
  folder?: string;
  switches?: string[];
  env?: Record<string, string>;
}

/**
 * Starts the app the way a person would and drives it over the debugging port. That works on the
 * installed app too: point WITHIN_TWO_APP at it.
 */
export async function open(options: Options = {}): Promise<Opened> {
  const { demo = true, speed = 40, scene = '', switches = [] } = options;
  const folder = options.folder ?? fs.mkdtempSync(path.join(os.tmpdir(), 'within-two-'));
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'within-two-temporary-'));
  const installed = process.env.WITHIN_TWO_APP;
  const port = await freePort();
  const args = [
    ...(installed ? [] : [desktop]),
    ...(demo ? ['--demo'] : []),
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${folder}`,
    ...(process.platform === 'linux' ? ['--no-sandbox', '--disable-gpu'] : []),
    ...switches,
  ];
  const child = spawn(installed ?? (require('electron') as string), args, {
    env: {
      ...process.env,
      ...{ TMPDIR: temporary, TEMP: temporary, TMP: temporary },
      WITHIN_TWO_SPEED: String(speed),
      WITHIN_TWO_SCENE: scene,
      ...options.env,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let printed = '';
  child.stdout?.on('data', (text) => (printed += text));
  child.stderr?.on('data', (text) => (printed += text));

  const browsers: Browser[] = [];
  const look = async () => {
    const browser = await connect(port, child, () => printed);
    browsers.push(browser);
    const page = await firstPage(browser);
    await page.locator('h1').first().waitFor();
    return page;
  };
  const close = async () => {
    for (const browser of browsers) await browser.close().catch(() => {});
    if (child.exitCode === null && child.signalCode === null) {
      child.kill();
      await once(child, 'exit');
    }
  };
  try {
    return { page: await look(), folder, temporary, child, output: () => printed, look, close };
  } catch (error) {
    await close();
    throw error;
  }
}

async function connect(port: number, child: ChildProcess, output: () => string): Promise<Browser> {
  const until = Date.now() + 30_000;
  for (;;) {
    try {
      return await chromium.connectOverCDP(`http://127.0.0.1:${port}`);
    } catch (error) {
      if (child.exitCode !== null) throw new Error(`The app closed by itself:\n${output()}`);
      if (Date.now() > until) throw error;
      await new Promise((resolve) => setTimeout(resolve, 150));
    }
  }
}

async function firstPage(browser: Browser): Promise<Page> {
  const context = browser.contexts()[0];
  if (!context) throw new Error('No window');
  return context.pages()[0] ?? (await context.waitForEvent('page'));
}

async function freePort(): Promise<number> {
  const server = net.createServer().listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address() as net.AddressInfo;
  server.close();
  return port;
}

export const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

/** The big line on the screen. */
export const title = (page: Page, text: string) =>
  expect(page.getByRole('heading', { level: 1, name: text, exact: true })).toBeVisible();

/** From the first screen to the signal check. */
export async function sitDown(page: Page, kind: 'someone' | 'yourself' = 'someone') {
  await button(page, kind === 'someone' ? 'Count someone' : 'On your own').click();
  await button(page, kind === 'someone' ? 'Call them over' : "I'm ready").click();
  await button(page, "I'm 18 or over and I agree").click();
}

/**
 * Files under a folder that hold these bytes. Windows locks some while the app runs, and one that
 * can't be read has to be too small for a video.
 */
export const holding = (folder: string, bytes: string | Buffer): string[] =>
  files(folder).filter((file) => {
    try {
      return fs.readFileSync(file).includes(bytes);
    } catch {
      return fs.statSync(file).size > 500_000;
    }
  });

/** Every web address the browser half of the app asked for, from the log it wrote. */
export const asked = (log: string): string[] => {
  const { events } = JSON.parse(fs.readFileSync(log, 'utf8')) as { events: unknown[] };
  expect(events.length).toBeGreaterThan(0);
  return [...new Set(JSON.stringify(events).match(/https?:\/\/[^"\\ ]+/g))];
};

/** Every file under a folder. */
export const files = (folder: string): string[] =>
  fs
    .readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => path.join(entry.parentPath, entry.name));
