import { beforeEach, expect, it, vi } from 'vitest';
import type { Listener } from '../src/screens/source.ts';

const sdk = vi.hoisted(() => ({
  made: [] as { heard: Record<string, (...args: unknown[]) => void>; destroyed: boolean }[],
  start: (): Promise<void> => Promise.resolve(),
}));

vi.mock('@smartspectra/node-sdk/renderer', async (original) => ({
  // Real codes, pretend SDK. Node sees this package's exports under "default".
  ...(await original<{ default: object }>()).default,
  SmartSpectraSDK: class {
    heard: Record<string, (...args: unknown[]) => void> = {};
    destroyed = false;
    constructor() {
      sdk.made.push(this);
    }
    on(name: string, listener: (...args: unknown[]) => void) {
      this.heard[name] = listener;
    }
    useMediaStream() {}
    start = () => sdk.start();
    destroy() {
      this.destroyed = true;
    }
  },
}));

const { LiveSource } = await import('../src/screens/live.ts');

function camera() {
  const track = { stopped: false, stop: () => (track.stopped = true), addEventListener: vi.fn() };
  return {
    track,
    stream: { getTracks: () => [track], getVideoTracks: () => [track] } as unknown as MediaStream,
  };
}
const listen = () =>
  ({ picture: vi.fn(), breathing: vi.fn(), framing: vi.fn(), trouble: vi.fn() }) satisfies Listener;
const useCamera = (getUserMedia: (wanted: MediaStreamConstraints) => Promise<MediaStream>) =>
  vi.stubGlobal('navigator', { mediaDevices: { getUserMedia } });

beforeEach(() => {
  sdk.made.length = 0;
  sdk.start = () => Promise.resolve();
});

it('asks for the picture and never for sound', async () => {
  const asked = vi.fn((_: MediaStreamConstraints) => Promise.resolve(camera().stream));
  useCamera(asked);
  await new LiveSource('desk').start(listen());
  expect(asked.mock.calls[0]?.[0]).toMatchObject({ audio: false, video: { deviceId: { exact: 'desk' } } });
});

it('turns the camera off again when Stop was pressed while it was still coming on', async () => {
  const { track, stream } = camera();
  let comeOn = (_: MediaStream) => {};
  useCamera(() => new Promise((resolve) => (comeOn = resolve)));
  const source = new LiveSource(null);
  const listener = listen();
  const started = source.start(listener);
  await source.stop();
  comeOn(stream);
  await started;
  expect(track.stopped).toBe(true);
  expect(listener.picture).not.toHaveBeenCalled();
  expect(sdk.made).toHaveLength(0);
});

it('stops the camera and the SDK together', async () => {
  const { track, stream } = camera();
  useCamera(() => Promise.resolve(stream));
  const source = new LiveSource(null);
  await source.start(listen());
  await source.stop();
  await source.stop();
  expect(track.stopped).toBe(true);
  expect(sdk.made[0]?.destroyed).toBe(true);
});

it.each([
  ['NotFoundError', 'no camera'],
  ['NotReadableError', 'camera busy'],
  ['NotAllowedError', 'camera blocked'],
  ['SomethingNew', 'stuck'],
])('says what is wrong when the camera gives %s', async (name, trouble) => {
  useCamera(() => Promise.reject(Object.assign(new Error('no'), { name })));
  const listener = listen();
  await new LiveSource(null).start(listener);
  expect(listener.trouble).toHaveBeenCalledWith(trouble, 'no');
});

it.each([
  [2, 'key refused'],
  [13, 'key refused'],
  [4, 'no credit'],
  [5, 'offline'],
  [6, 'offline'],
  [8, 'stuck'],
])('turns SDK error %i into "%s"', async (code, trouble) => {
  useCamera(() => Promise.resolve(camera().stream));
  const listener = listen();
  await new LiveSource(null).start(listener);
  sdk.made[0]?.heard.error?.(code, 'details', false);
  expect(listener.trouble).toHaveBeenCalledWith(trouble, 'details');
});

it('treats a slow camera as advice and lets single bad frames pass', async () => {
  useCamera(() => Promise.resolve(camera().stream));
  const listener = listen();
  await new LiveSource(null).start(listener);
  for (const code of [9, 10, 11, 14]) sdk.made[0]?.heard.error?.(code, '', true);
  expect(listener.trouble).not.toHaveBeenCalled();
  expect(listener.framing).toHaveBeenCalledWith('slow');
});

it('reports an SDK that refuses to start', async () => {
  useCamera(() => Promise.resolve(camera().stream));
  sdk.start = () => Promise.reject(Object.assign(new Error('bad key'), { code: 2 }));
  const listener = listen();
  await new LiveSource(null).start(listener);
  expect(listener.trouble).toHaveBeenCalledWith('key refused', 'bad key');
});
