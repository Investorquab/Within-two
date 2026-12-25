import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { expect, test } from '@playwright/test';
import { type Opened, open, title } from './open.ts';

const program = process.env.WITHIN_TWO_APP ?? '';
test.skip(process.platform !== 'win32' || !program, 'Only for the Windows program');

let app: Opened;
test.afterEach(async () => app?.close());

test('loads the SDK and the C++ runtime from its own folder, so a bare PC can run it', async () => {
  app = await open({ demo: false });
  const listed = execFileSync(
    'powershell',
    ['-NoProfile', '-Command', `(Get-Process -Id ${app.child.pid}).Modules.FileName`],
    { encoding: 'utf8' },
  );
  const loaded = listed.split(/\r?\n/).map((file) => file.trim().toLowerCase());
  const folder = path.dirname(program).toLowerCase();
  const from = (name: string) => loaded.filter((file) => path.basename(file) === name).map(path.dirname);
  for (const name of ['smartspectra_capi.dll', 'smartspectra.dll', 'opencv_world4100.dll']) {
    expect(from(name), name).toEqual([path.join(folder, 'resources', 'smartspectra')]);
  }
  for (const name of ['msvcp140.dll', 'vcruntime140.dll', 'vcruntime140_1.dll']) {
    expect(from(name), name).toEqual([folder]);
  }
});

test('carries the licences of everything inside it', () => {
  const licences = fs.readdirSync(path.join(path.dirname(program), 'resources', 'licences'));
  expect(licences).toEqual(
    expect.arrayContaining(['THIRD_PARTY.md', 'react.txt', 'overpass.txt', 'recordings.txt', 'smartspectra']),
  );
});

test("can't be used to run somebody else's script", async () => {
  // Built the usual way, any Electron app doubles as Node. Malware uses that to work under a trusted name.
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'within-two-script-'));
  const script = path.join(folder, 'script.cjs').replaceAll('\\', '/');
  const proof = path.join(folder, 'it ran');
  fs.writeFileSync(script, `require('node:fs').writeFileSync(${JSON.stringify(proof)}, '')`);
  const inspector = 9329;
  // As Node it would turn down these switches and close. It has to open like any other time.
  app = await open({
    env: { ELECTRON_RUN_AS_NODE: '1', NODE_OPTIONS: `--require "${script}"` },
    switches: [`--inspect=${inspector}`, `--require=${script}`],
  });
  await title(app.page, "Count someone's breathing");
  expect(fs.existsSync(proof)).toBe(false);
  const answers = await new Promise((resolve) => {
    net.connect(inspector, '127.0.0.1', () => resolve(true)).on('error', () => resolve(false));
  });
  expect(answers).toBe(false);
});
