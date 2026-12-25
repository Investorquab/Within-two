import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { type Listener, makeClock } from '../src/screens/source.ts';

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

const { ProcessingStatus, ValidationCode } = await import('@smartspectra/node-sdk/renderer');
/** What it learns about the computer lasts until the app is closed, so every test starts the app anew. */
let LiveSource: typeof import('../src/screens/live.ts').LiveSource;

function camera() {
  const track = { stopped: false, stop: () => (track.stopped = true), addEventListener: vi.fn() };
  return {
    track,
    stream: { getTracks: () => [track], getVideoTracks: () => [track] } as unknown as MediaStream,
  };
}
const listen = () =>
  ({ picture: vi.fn(), breathing: vi.fn(), framing: vi.fn(), trouble: vi.fn() }) satisfies Listener;
/** What is plugged in, as the browser lists it. */
const DEVICES = [
  { kind: 'audioinput', label: 'Desk camera', deviceId: 'its microphone' },
  { kind: 'videoinput', label: 'Built-in camera', deviceId: '1' },
  { kind: 'videoinput', label: 'Desk camera', deviceId: '2' },
];
const useCamera = (getUserMedia: (wanted: MediaStreamConstraints) => Promise<MediaStream>) =>
  vi.stubGlobal('navigator', {
    mediaDevices: { getUserMedia, enumerateDevices: () => Promise.resolve(DEVICES) },
  });
/** The app's way to a camera: the first one found, or the one with this name. */
const source = (camera: string | null = null) => new LiveSource(makeClock(), camera);
/** What the SDK does when the app leaves the camera to it. */
const sdkOpens = (stream: Promise<MediaStream>) => {
  sdk.start = async (made) => {
    made.heard.streamAvailable?.(await stream);
  };
};

beforeEach(async () => {
  vi.resetModules();
  ({ LiveSource } = await import('../src/screens/live.ts'));
  sdk.made.length = 0;
  sdk.start = () => Promise.resolve();
  vi.stubGlobal('VideoFrame', class {});
  useCamera(() => Promise.reject(new Error('The SDK opens the camera')));
});

it('lets the SDK open the camera, and shows its picture', async () => {
  const { stream } = camera();
  sdkOpens(Promise.resolve(stream));
  const listener = listen();
  await source().start(listener);
  expect(listener.picture).toHaveBeenCalledWith(stream);
  expect(listener.trouble).not.toHaveBeenCalled();
});

it('gives the SDK the camera somebody picked, and never asks for sound', async () => {
  const { stream } = camera();
  const asked = vi.fn((_: MediaStreamConstraints) => Promise.resolve(stream));
  useCamera(asked);
  const listener = listen();
  await source('Desk camera').start(listener);
  expect(asked.mock.calls[0]?.[0]).toMatchObject({ audio: false, video: { deviceId: { exact: '2' } } });
  expect(sdk.made[0]?.given).toBe(stream);
  expect(listener.picture).toHaveBeenCalledWith(stream);
});

it("says so when the camera somebody picked isn't plugged in, and doesn't film with another one", async () => {
  const asked = vi.fn(() => Promise.resolve(camera().stream));
  useCamera(asked);
  const listener = listen();
  await source('Old camera').start(listener);
  expect(asked).not.toHaveBeenCalled();
  expect(listener.picture).not.toHaveBeenCalled();
  expect(listener.trouble).toHaveBeenCalledWith('no camera', "Old camera isn't plugged in");
});

it("knows how far apart the app's clock and the SDK's are, however often Windows sets its own", async () => {
  vi.useFakeTimers({ now: 1_800_000_000_000 });
  const live = new LiveSource(makeClock(), null);
  // Windows sets its clock back while they read the card, and the SDK begins to count from there.
  vi.setSystemTime(Date.now() - 30_000);
  const listener = listen();
  await live.start(listener);
  vi.setSystemTime(Date.now() + 90_000);
  sdk.made[0]?.heard.metrics?.(new Uint8Array());
  vi.useRealTimers();
  expect(listener.breathing.mock.calls[0]?.[1]).toBeCloseTo(30);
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
  await source('Desk camera').start(listener);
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

it.each([null, 'Desk camera'])(
  'turns the camera (%s) off again when Stop was pressed while it was still coming on',
  async (picked) => {
    const { track, stream } = camera();
    let comeOn = (_: MediaStream) => {};
    const coming = new Promise<MediaStream>((resolve) => (comeOn = resolve));
    if (picked) useCamera(() => coming);
    else sdkOpens(coming);
    const live = source(picked);
    const listener = listen();
    const started = live.start(listener);
    await live.stop();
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
  const live = source();
  await live.start(listen());
  await live.stop();
  await live.stop();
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
  await source().start(left);
  expect(left.trouble).toHaveBeenCalledWith(trouble, "The SDK couldn't open it");

  useCamera(() => Promise.reject(cause));
  const picked = listen();
  await source('Desk camera').start(picked);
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
  await source().start(listener);
  sdk.made[0]?.heard.error?.(code, 'details', false);
  expect(listener.trouble).toHaveBeenCalledWith(trouble, 'details');
});

describe('on a computer that is too slow for the full picture', () => {
  /** The SDK gets too few pictures for so many seconds, and says so with every one. Then enough for some. */
  const slowFor = (seconds: number, fine = 0) => {
    for (let i = 0; i < seconds + fine; i++) {
      const code = i < seconds ? ValidationCode.kFrameRateTooLow : ValidationCode.kOk;
      sdk.made.at(-1)?.heard.validationStatus?.(code);
      vi.advanceTimersByTime(1000);
    }
  };
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it('takes a smaller one after that, from any camera', async () => {
    const { stream } = camera();
    const asked = vi.fn((_: MediaStreamConstraints) => Promise.resolve(stream));
    useCamera(asked);
    await source().start(listen());
    expect(asked).not.toHaveBeenCalled();
    sdk.made[0]?.heard.error?.(14, 'details', true);

    await source().start(listen());
    await source('Desk camera').start(listen());
    const smaller = { width: { ideal: 960 }, height: { ideal: 540 }, frameRate: { ideal: 30 } };
    expect(asked.mock.calls).toEqual([
      [{ audio: false, video: { facingMode: 'user', ...smaller } }],
      [{ audio: false, video: { deviceId: { exact: '2' }, ...smaller } }],
    ]);
    expect(sdk.made.slice(1).map(({ given }) => given)).toEqual([stream, stream]);
  });

  it("doesn't wait forever for a signal that can't get clear, but does carry on with the smaller one", async () => {
    useCamera(() => Promise.resolve(camera().stream));
    const first = listen();
    await source().start(first);
    slowFor(20);
    expect(first.trouble).not.toHaveBeenCalled();
    slowFor(1);
    expect(first.trouble.mock.calls).toEqual([['too slow']]);

    const second = listen();
    await source().start(second);
    slowFor(60);
    expect(second.trouble).not.toHaveBeenCalled();
    expect(second.framing).toHaveBeenLastCalledWith('slow');
  });

  it.each([
    [3, 1, 'is too slow for it'],
    [2, 2, 'may still get there'],
  ])('that is slow for %i seconds, then fine for %i, and so on, %s', async (slow, fine, verdict) => {
    const listener = listen();
    await source().start(listener);
    for (let i = 0; i < 9; i++) slowFor(slow, fine);
    expect(listener.trouble).not.toHaveBeenCalled();
    for (let i = 0; i < 9; i++) slowFor(slow, fine);
    expect(listener.trouble).toHaveBeenCalledTimes(verdict === 'is too slow for it' ? 1 : 0);
  });

  it.each(['clear', 'minute'] as const)('never gives up after it heard "%s"', async (word) => {
    const listener = listen();
    const live = source();
    await live.start(listener);
    live[word]();
    slowFor(60);
    expect(listener.trouble).not.toHaveBeenCalled();
  });
});

it('lets single bad frames pass', async () => {
  const listener = listen();
  await source().start(listener);
  for (const code of [9, 10, 11]) sdk.made[0]?.heard.error?.(code, '', true);
  expect(listener.trouble).not.toHaveBeenCalled();
});

it('reports an SDK that refuses to start', async () => {
  sdk.start = () => Promise.reject(Object.assign(new Error('bad key'), { code: 2 }));
  const listener = listen();
  await source().start(listener);
  expect(listener.trouble).toHaveBeenCalledWith('key refused', 'bad key');
});

it('notices when the SDK goes silent in the middle, and says it only once', async () => {
  vi.useFakeTimers();
  const listener = listen();
  const live = new LiveSource(makeClock(), null);
  await live.start(listener);
  // It takes a while to begin, and says so itself when it can't.
  vi.advanceTimersByTime(60_000);
  expect(listener.trouble).not.toHaveBeenCalled();
  for (let i = 0; i < 30; i++) {
    sdk.made[0]?.heard.validationStatus?.(0);
    vi.advanceTimersByTime(1000);
  }
  expect(listener.trouble).not.toHaveBeenCalled();
  vi.advanceTimersByTime(60_000);
  vi.useRealTimers();
  expect(listener.trouble.mock.calls).toEqual([['stuck']]);
});

it("doesn't call it silence after an error or after Stop", async () => {
  vi.useFakeTimers();
  const [failed, stopped] = [listen(), listen()];
  await new LiveSource(makeClock(), null).start(failed);
  const live = new LiveSource(makeClock(), null);
  await live.start(stopped);
  for (const { heard } of sdk.made) heard.validationStatus?.(0);
  sdk.made[0]?.heard.error?.(14, 'details', true);
  await live.stop();
  vi.advanceTimersByTime(60_000);
  vi.useRealTimers();
  expect(failed.trouble.mock.calls).toEqual([['too slow', 'details']]);
  expect(stopped.trouble).not.toHaveBeenCalled();
});
