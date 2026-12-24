import { beforeEach, expect, it, vi } from 'vitest';
import type { Listener } from '../src/screens/source.ts';

interface Made {
  heard: Record<string, (...args: unknown[]) => void>;
  given: MediaStream | null;
  destroyed: boolean;
}
const sdk = vi.hoisted(() => ({
  made: [] as Made[],
  start: (_: Made): Promise<void> => Promise.resolve(),
}));

vi.mock('@smartspectra/node-sdk/renderer', async (original) => ({
  // Real codes, pretend SDK. Node sees this package's exports under "default".
  ...(await original<{ default: object }>()).default,
  SmartSpectraSDK: class implements Made {
    heard: Made['heard'] = {};
    given: MediaStream | null = null;
    destroyed = false;
    constructor() {
      sdk.made.push(this);
    }
    on(name: string, listener: (...args: unknown[]) => void) {
      this.heard[name] = listener;
    }
    useMediaStream(stream: MediaStream) {
      this.given = stream;
    }
    start = () => sdk.start(this);
    destroy() {
      this.destroyed = true;
    }
  },
}));

const { ProcessingStatus } = await import('@smartspectra/node-sdk/renderer');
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
/** What the SDK does when the app leaves the camera to it. */
const sdkOpens = (stream: Promise<MediaStream>) => {
  sdk.start = async (made) => {
    made.heard.streamAvailable?.(await stream);
  };
};

beforeEach(() => {
  sdk.made.length = 0;
  sdk.start = () => Promise.resolve();
  useCamera(() => Promise.reject(new Error('The SDK opens the camera')));
});

it('lets the SDK open the camera, and shows its picture', async () => {
  const { stream } = camera();
  sdkOpens(Promise.resolve(stream));
  const listener = listen();
  await new LiveSource(null).start(listener);
  expect(listener.picture).toHaveBeenCalledWith(stream);
  expect(listener.trouble).not.toHaveBeenCalled();
});

it('gives the SDK the camera somebody picked, and never asks for sound', async () => {
  const { stream } = camera();
  const asked = vi.fn((_: MediaStreamConstraints) => Promise.resolve(stream));
  useCamera(asked);
  const listener = listen();
  await new LiveSource('desk').start(listener);
  expect(asked.mock.calls[0]?.[0]).toMatchObject({ audio: false, video: { deviceId: { exact: 'desk' } } });
  expect(sdk.made[0]?.given).toBe(stream);
  expect(listener.picture).toHaveBeenCalledWith(stream);
});

it('holds a picked camera still once the SDK measures, as far as that camera can', async () => {
  const { stream, track } = camera();
  const applyConstraints = vi.fn((_: MediaTrackConstraints) => Promise.reject(new Error('It moved')));
  const can = {
    exposureMode: ['continuous', 'manual'],
    whiteBalanceMode: ['continuous'],
    focusMode: ['manual'],
  };
  Object.assign(track, { getCapabilities: () => can, applyConstraints });
  useCamera(() => Promise.resolve(stream));
  const listener = listen();
  await new LiveSource('desk').start(listener);
  const status = sdk.made[0]?.heard.processingStatus;
  status?.(ProcessingStatus.kIdle);
  expect(applyConstraints).not.toHaveBeenCalled();
  status?.(ProcessingStatus.kRunning);
  // One mode the camera doesn't have would make it refuse the others too.
  expect(applyConstraints.mock.calls).toEqual([
    [{ advanced: [{ exposureMode: 'manual', focusMode: 'manual' }] }],
  ]);
  await Promise.resolve();
  expect(listener.trouble).not.toHaveBeenCalled();
});

it.each([null, 'desk'])(
  'turns the camera (%s) off again when Stop was pressed while it was still coming on',
  async (picked) => {
    const { track, stream } = camera();
    let comeOn = (_: MediaStream) => {};
    const coming = new Promise<MediaStream>((resolve) => (comeOn = resolve));
    if (picked) useCamera(() => coming);
    else sdkOpens(coming);
    const source = new LiveSource(picked);
    const listener = listen();
    const started = source.start(listener);
    await source.stop();
    comeOn(stream);
    await started;
    expect(track.stopped).toBe(true);
    expect(listener.picture).not.toHaveBeenCalled();
    expect(sdk.made[0]).toMatchObject({ destroyed: true, given: null });
  },
);

it('stops the camera and the SDK together', async () => {
  const { track, stream } = camera();
  sdkOpens(Promise.resolve(stream));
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
  const cause = Object.assign(new Error('no'), { name });
  sdk.start = () => Promise.reject(new Error("The SDK couldn't open it", { cause }));
  const left = listen();
  await new LiveSource(null).start(left);
  expect(left.trouble).toHaveBeenCalledWith(trouble, "The SDK couldn't open it");

  useCamera(() => Promise.reject(cause));
  const picked = listen();
  await new LiveSource('desk').start(picked);
  expect(picked.trouble).toHaveBeenCalledWith(trouble, 'no');
});

it.each([
  [2, 'key refused'],
  [13, 'key refused'],
  [4, 'no credit'],
  [5, 'offline'],
  [6, 'offline'],
  [8, 'stuck'],
  [14, 'too slow'],
])('turns SDK error %i into "%s"', async (code, trouble) => {
  const listener = listen();
  await new LiveSource(null).start(listener);
  sdk.made[0]?.heard.error?.(code, 'details', false);
  expect(listener.trouble).toHaveBeenCalledWith(trouble, 'details');
});

it('lets single bad frames pass', async () => {
  const listener = listen();
  await new LiveSource(null).start(listener);
  for (const code of [9, 10, 11]) sdk.made[0]?.heard.error?.(code, '', true);
  expect(listener.trouble).not.toHaveBeenCalled();
});

it('reports an SDK that refuses to start', async () => {
  sdk.start = () => Promise.reject(Object.assign(new Error('bad key'), { code: 2 }));
  const listener = listen();
  await new LiveSource(null).start(listener);
  expect(listener.trouble).toHaveBeenCalledWith('key refused', 'bad key');
});
