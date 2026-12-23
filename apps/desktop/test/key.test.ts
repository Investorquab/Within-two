import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { beforeEach, expect, it } from 'vitest';
import { KeyStore, type Safe } from '../src/main/key.ts';

const KEY = 'pk_live_0123456789abcdef';
let file: string;

/** Turns the text round, so a test can tell sealed from open. */
const safe = (more: Partial<Safe> = {}): Safe => ({
  isEncryptionAvailable: () => true,
  encryptString: (text) => Buffer.from([...text].reverse().join('')),
  decryptString: (sealed) => [...sealed.toString()].reverse().join(''),
  ...more,
});

beforeEach(() => {
  file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'within-two-')), 'presage-key');
});

it('keeps a key sealed on disk and reads it back after a restart', () => {
  expect(new KeyStore(file, safe()).save(KEY)).toBe('saved');
  expect(fs.readFileSync(file, 'utf8')).not.toContain(KEY);
  expect(new KeyStore(file, safe()).read()).toBe(KEY);
});

it('takes a key pasted with spaces, a new line or quotes round it', () => {
  const store = new KeyStore(file, safe());
  store.save(`  "${KEY}"\n`);
  expect(store.read()).toBe(KEY);
});

it.each(['', '   ', 'short', 'two words here', 'x'.repeat(301), 'ключ-ключ-ключ'])('refuses %j', (text) => {
  const store = new KeyStore(file, safe());
  expect(store.save(text)).toBe('not a key');
  expect(store.read()).toBeNull();
  expect(fs.existsSync(file)).toBe(false);
});

it.each([
  ['there is no encryption', { isEncryptionAvailable: () => false }],
  ['Linux would use a fixed password', { getSelectedStorageBackend: () => 'basic_text' }],
])('never writes the key down when %s', (_, more) => {
  const store = new KeyStore(file, safe(more));
  expect(store.save(KEY)).toBe('for now');
  expect(store.read()).toBe(KEY);
  expect(fs.existsSync(file)).toBe(false);
  expect(new KeyStore(file, safe(more)).read()).toBeNull();
});

it('holds on to the key for now when the disk refuses', () => {
  fs.mkdirSync(file);
  const store = new KeyStore(file, safe());
  expect(store.save(KEY)).toBe('for now');
  expect(store.read()).toBe(KEY);
});

it('asks again when the file was sealed for someone else', () => {
  new KeyStore(file, safe()).save(KEY);
  const broken = safe({
    decryptString: () => {
      throw new Error('wrong user');
    },
  });
  expect(new KeyStore(file, broken).read()).toBeNull();
});

it('forgets the key, in memory and on disk', () => {
  const store = new KeyStore(file, safe());
  store.save(KEY);
  store.forget();
  expect(store.read()).toBeNull();
  expect(fs.existsSync(file)).toBe(false);
  expect(() => store.forget()).not.toThrow();
});
