import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { Kept } from '@within-two/core';
import { beforeEach, expect, it } from 'vitest';
import { KeptFile } from '../src/main/keptFile.ts';

const entry = (yours: number): Kept => ({
  day: '2026-12-24',
  kind: 'someone',
  minutes: [
    { yours, camera: 17 },
    { yours: null, camera: null },
  ],
});
let file: string;

beforeEach(() => {
  file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'within-two-')), 'kept-counts.json');
});

it('keeps counts in order, and only what was agreed', () => {
  const kept = new KeptFile(file);
  kept.add({ ...entry(16), name: 'Ama', video: 'blob:1' });
  kept.add(entry(18));
  expect(new KeptFile(file).list()).toEqual([entry(16), entry(18)]);
  expect(fs.readFileSync(file, 'utf8')).not.toMatch(/Ama|blob|name|video/);
});

it.each([null, 'text', {}, { ...entry(16), day: 'yesterday' }, { ...entry(16), minutes: 'none' }])(
  "won't keep %j",
  (bad) => {
    const kept = new KeptFile(file);
    expect(kept.add(bad)).toBe(false);
    expect(kept.list()).toEqual([]);
  },
);

it('starts again from a damaged file, and skips entries it cannot read', () => {
  fs.writeFileSync(file, '{"half": ');
  expect(new KeptFile(file).list()).toEqual([]);
  // A day that isn't one used to leave the whole window empty.
  fs.writeFileSync(file, JSON.stringify([entry(16), 'rubbish', { ...entry(18), day: '2026-99-99' }]));
  expect(new KeptFile(file).list()).toEqual([entry(16)]);
});

it('holds the latest 200', () => {
  fs.writeFileSync(file, JSON.stringify(Array.from({ length: 200 }, () => entry(10))));
  const kept = new KeptFile(file);
  kept.add(entry(20));
  const all = kept.list();
  expect(all).toHaveLength(200);
  expect(all.at(-1)).toEqual(entry(20));
});

it('says so when the disk refuses, and keeps what was there', () => {
  const kept = new KeptFile(file);
  kept.add(entry(16));
  // A folder stands where the new file should go.
  fs.mkdirSync(`${file}.new`);
  expect(kept.add(entry(18))).toBe(false);
  expect(kept.list()).toEqual([entry(16)]);
});

it('leaves nothing behind when it says that nothing was kept', () => {
  const kept = new KeptFile(file);
  // Something stands where the counts belong and won't move, like a file that another program holds.
  fs.mkdirSync(path.join(file, 'held'), { recursive: true });
  expect(kept.add(entry(16))).toBe(false);
  expect(fs.readdirSync(path.dirname(file))).toEqual(['kept-counts.json']);
});

it('deletes everything', () => {
  const kept = new KeptFile(file);
  kept.add(entry(16));
  // What a crash halfway through saving leaves behind.
  fs.copyFileSync(file, `${file}.new`);
  kept.clear();
  expect(kept.list()).toEqual([]);
  expect(fs.readdirSync(path.dirname(file))).toEqual([]);
});
