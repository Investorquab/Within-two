import { decodeMetrics } from '@smartspectra/node-sdk/messages';
import {
  MetricType,
  ProcessingStatus,
  SmartSpectraErrorCode,
  SmartSpectraSDK,
  ValidationCode,
} from '@smartspectra/node-sdk/renderer';
import type { BreathingMessage } from '@within-two/core';
import type { Clock, Framing, Listener, Source, Trouble } from './source.ts';

const FRAMING: Record<number, Framing> = {
  [ValidationCode.kOk]: 'ok',
  [ValidationCode.kNoFaceFound]: 'no face',
  [ValidationCode.kMultipleFacesFound]: 'two faces',
  [ValidationCode.kFaceNotCentered]: 'off centre',
  [ValidationCode.kFaceSizeOutOfRange]: 'too far',
  [ValidationCode.kFaceTooClose]: 'too close',
  [ValidationCode.kFaceTooFar]: 'too far',
  [ValidationCode.kFaceTooHigh]: 'too high',
  [ValidationCode.kFaceTooLow]: 'too low',
  [ValidationCode.kFaceNotForward]: 'turned away',
  [ValidationCode.kTooDark]: 'too dark',
  [ValidationCode.kTooBright]: 'too bright',
  [ValidationCode.kChestNotVisible]: 'no chest',
  [ValidationCode.kCameraTuning]: 'settling',
  [ValidationCode.kFrameRateTooLow]: 'slow',
  [ValidationCode.kExcessiveMotion]: 'moving',
};

const TROUBLE: Record<number, Trouble> = {
  [SmartSpectraErrorCode.kAuthenticationFailed]: 'key refused',
  [SmartSpectraErrorCode.kMetricNotAuthorized]: 'key refused',
  [SmartSpectraErrorCode.kCreditExhausted]: 'no credit',
  [SmartSpectraErrorCode.kNetworkError]: 'offline',
  [SmartSpectraErrorCode.kServerError]: 'offline',
  [SmartSpectraErrorCode.kInputUnavailable]: 'camera busy',
  // The SDK has ended its session by then, and its guide says to leave starting again to the person.
  [SmartSpectraErrorCode.kSustainedLowFrameRate]: 'too slow',
};

/** Single frames that went wrong. If enough are lost, the minute shows a hole and gets no answer. */
const PASSING: number[] = [
  SmartSpectraErrorCode.kFrameConversionFailed,
  SmartSpectraErrorCode.kNonMonotonicTimestamp,
  SmartSpectraErrorCode.kTimestampGap,
];

const CAMERA_TROUBLE: Record<string, Trouble> = {
  NotAllowedError: 'camera blocked',
  NotFoundError: 'no camera',
  OverconstrainedError: 'no camera',
  NotReadableError: 'camera busy',
  AbortError: 'camera busy',
};

/** Seconds without a word from the SDK, in the middle of measuring, that mean it has stopped. */
const SILENCE = 5;
/** Seconds of too few pictures after which waiting for a clear signal won't help. */
const SLOW = 20;

/** What the SDK asks a camera for, because its measuring is tuned for that. */
const FULL = { width: { ideal: 1280 }, height: { ideal: 720 } };
/** Less work for a slow computer, and it still counts right. At half the width it can't find the chest. */
const SMALLER = { width: { ideal: 960 }, height: { ideal: 540 } };

/** The webcam, with the SmartSpectra SDK measuring breathing from it. */
export class LiveSource implements Source {
  /** This computer couldn't keep up with the full picture. It gets the smaller one until the app is closed. */
  static #slow = false;
  /** It has been clear, or somebody is counting. From then on it isn't given up for being slow. */
  #underWay = false;
  #stream: MediaStream | null = null;
  #sdk: SmartSpectraSDK | null = null;
  #stopped = false;
  #watch: ReturnType<typeof setInterval> | undefined;

  /** `camera` is the name of the one picked in Settings, if any. */
  constructor(
    private readonly clock: Clock,
    private readonly camera: string | null,
  ) {}

  async start(listener: Listener): Promise<void> {
    sizeAsShown();
    // The key is not here. The main process adds it on the way to the SDK, and holds every screen to these
    // two signals (see src/main/guard.ts).
    const sdk = new SmartSpectraSDK({
      requestedMetrics: [MetricType.CHEST_BREATHING, MetricType.BREATHING_RATE],
      enableTelemetry: false,
    });
    this.#sdk = sdk;
    const trouble: Listener['trouble'] = (what, ...detail) => {
      clearInterval(this.#watch);
      if (what === 'too slow') LiveSource.#slow = true;
      listener.trouble(what, ...detail);
    };
    // It says something about every picture. Should it stop without an error, nobody would notice.
    let heard: number | null = null;
    let framing: Framing = 'settling';
    let slow = 0;
    this.#watch = setInterval(() => {
      if (heard !== null && this.clock.now() - heard > SILENCE) return trouble('stuck');
      // The SDK itself only gives up when there are far too few. On a computer at its limit the hint comes
      // and goes, so a good second makes up for a bad one.
      slow = framing === 'slow' ? slow + 1 : Math.max(0, slow - 1);
      if (slow > SLOW && !this.#underWay && !LiveSource.#slow) trouble('too slow');
    }, 1000);
    const show = (stream: MediaStream) => {
      this.#stream = stream;
      // Stop was pressed while the camera was still coming on.
      if (this.#stopped) return void this.stop();
      listener.picture(stream);
      stream.getVideoTracks()[0]?.addEventListener('ended', () => trouble('no camera'));
    };
    // The SDK reads the computer's clock when the camera starts, and counts on from there. Windows may have
    // corrected that one after ours was set.
    const ahead = this.clock.now() - Date.now() / 1000;
    sdk.on('streamAvailable', show);
    sdk.on('metrics', (buffer) => {
      heard = this.clock.now();
      listener.breathing(decodeMetrics(buffer).breathing as BreathingMessage, ahead);
    });
    sdk.on('validationStatus', (code) => {
      heard = this.clock.now();
      framing = FRAMING[code] ?? 'ok';
      listener.framing(framing);
    });
    sdk.on('error', (code, message) => {
      if (!PASSING.includes(code)) trouble(TROUBLE[code] ?? 'stuck', message);
    });
    try {
      // Left to itself, the SDK opens the camera, holds its brightness, colour and focus still while it
      // measures, and turns it off again. Only for a camera somebody picked, or a smaller picture, does the
      // app open it instead, and then all of that is up to the app.
      if (this.camera || LiveSource.#slow) {
        const stream = await openCamera(this.camera, LiveSource.#slow ? SMALLER : FULL);
        show(stream);
        if (this.#stopped) return;
        sdk.on('processingStatus', (status) => {
          if (status === ProcessingStatus.kRunning) void holdStill(stream);
        });
        sdk.useMediaStream(stream);
      }
      await sdk.start();
    } catch (error) {
      // When the camera is the problem, the browser's own error is inside the SDK's.
      const { code, name, message, cause } = error as Error & { code?: unknown };
      const what = CAMERA_TROUBLE[(cause as Error | undefined)?.name ?? name] ?? TROUBLE[Number(code)];
      if (code !== 'SMARTSPECTRA_DESTROYED') trouble(what ?? 'stuck', message);
    }
  }

  clear(): void {
    this.#underWay = true;
  }

  minute(): void {
    this.#underWay = true;
  }

  async stop(): Promise<void> {
    this.#stopped = true;
    clearInterval(this.#watch);
    this.#sdk?.destroy();
    this.#sdk = null;
    for (const track of this.#stream?.getTracks() ?? []) track.stop();
    this.#stream = null;
  }
}

/**
 * Makes a picture as large for the SDK as it is on the screen.
 *
 * When a camera doesn't have the size it's asked for, Chromium passes its pictures on as they are, with a note
 * how large to show them. The SDK draws them in that size, but on a sheet as large as the camera's own picture.
 * It would measure somebody small and off centre, with nothing around them.
 */
function sizeAsShown() {
  const asShown = { codedWidth: 'displayWidth', codedHeight: 'displayHeight' } as const;
  for (const [own, shown] of Object.entries(asShown)) {
    const get = function (this: VideoFrame) {
      return this[shown];
    };
    Object.defineProperty(VideoFrame.prototype, own, { get, configurable: true });
  }
}

/** The one with this name, because every camera gets a new id each time the app starts. Or else the usual one. */
async function openCamera(name: string | null, size: typeof FULL): Promise<MediaStream> {
  let which: MediaTrackConstraints = { facingMode: 'user' };
  if (name) {
    const devices = await navigator.mediaDevices.enumerateDevices();
    const found = devices.find(({ kind, label }) => kind === 'videoinput' && label === name);
    if (!found) throw new DOMException(`${name} isn't plugged in`, 'NotFoundError');
    which = { deviceId: { exact: found.deviceId } };
  }
  return navigator.mediaDevices.getUserMedia({
    audio: false,
    video: { ...which, ...size, frameRate: { ideal: 30 } },
  });
}

/** Whichever of the three this camera can hold. One that refuses can still be measured from. */
async function holdStill(stream: MediaStream): Promise<void> {
  const [track] = stream.getVideoTracks();
  const can = track?.getCapabilities() as Record<string, unknown> | undefined;
  const held = ['exposureMode', 'whiteBalanceMode', 'focusMode'].flatMap((mode) => {
    const ways = can?.[mode];
    return Array.isArray(ways) && ways.includes('manual') ? [[mode, 'manual']] : [];
  });
  if (held.length) await track?.applyConstraints({ advanced: [Object.fromEntries(held)] }).catch(() => {});
}
