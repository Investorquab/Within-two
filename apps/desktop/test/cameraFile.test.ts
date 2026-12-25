import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { beforeEach, expect, it } from 'vitest';
import { CameraFile } from '../src/main/cameraFile.ts';

let file: string;
beforeEach(() => {
  file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'within-two-')), 'camera.txt');
});

it('remembers the camera that was picked, until the first one found is good enough again', () => {
  const camera = new CameraFile(file);
  expect(camera.read()).toBeNull();
  camera.save('Kamera (0c45:6366)');
  expect(new CameraFile(file).read()).toBe('Kamera (0c45:6366)');
  camera.save(null);
  expect(camera.read()).toBeNull();
  expect(fs.existsSync(file)).toBe(false);
});

it('takes nothing but a name of a sensible length', () => {
  const camera = new CameraFile(file);
  for (const odd of [undefined, 7, {}, ['a'], '']) {
    camera.save(odd);
    expect(camera.read()).toBeNull();
  }
  camera.save('a'.repeat(5000));
  expect(camera.read()).toHaveLength(200);
});

it('carries on when the file is in the way or the folder is gone', () => {
  fs.mkdirSync(file);
  const camera = new CameraFile(file);
  expect(() => camera.save('Desk camera')).not.toThrow();
  expect(() => camera.save(null)).not.toThrow();
  expect(camera.read()).toBeNull();
  expect(() => new CameraFile(path.join(file, 'nowhere', 'camera.txt')).save('Desk camera')).not.toThrow();
});
