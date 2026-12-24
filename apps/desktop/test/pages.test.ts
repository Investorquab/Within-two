import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { beforeAll, expect, it } from 'vitest';
import { servePage } from '../src/main/pages.ts';

let screens: string;

beforeAll(() => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'within-two-'));
  screens = path.join(root, 'screens');
  fs.mkdirSync(path.join(screens, 'assets'), { recursive: true });
  fs.mkdirSync(path.join(root, 'screens-old'));
  fs.writeFileSync(path.join(screens, 'index.html'), '<h1>Home</h1>');
  fs.writeFileSync(path.join(screens, 'assets', 'app.js'), 'let a');
  fs.writeFileSync(path.join(screens, 'notes.txt'), 'private');
  fs.writeFileSync(path.join(root, 'secret.html'), 'secret');
  fs.writeFileSync(path.join(root, 'screens-old', 'index.html'), 'old');
});

it('serves the built screens, with nothing allowed in from outside', async () => {
  const page = await servePage('app://within-two/index.html', screens);
  expect(page.status).toBe(200);
  expect(await page.text()).toBe('<h1>Home</h1>');
  const policy = page.headers.get('content-security-policy');
  expect(policy).toContain("default-src 'none'");
  expect(policy).not.toMatch(/unsafe|https?:|connect-src/);
  // Presage's README asks for this one.
  expect(policy).toContain('worker-src blob:');
  expect(
    (await servePage('app://within-two/assets/app.js?v=1', screens)).headers.get('content-type'),
  ).toMatch('text/javascript');
});

it.each([
  'app://within-two/',
  'app://within-two/missing.html',
  'app://within-two/notes.txt',
  'app://within-two/%2e%2e/secret.html',
  'app://within-two/..%2fsecret.html',
  'app://within-two/..%5csecret.html',
  'app://within-two/%2e%2e%2fscreens-old/index.html',
  'app://within-two/%E0%A4%A.html',
  'app://somewhere-else/index.html',
  'not a url',
])('finds nothing at %s', async (url) => {
  expect((await servePage(url, screens)).status).toBe(404);
});
