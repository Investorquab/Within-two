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

/** The webcam, with the SmartSpectra SDK measuring breathing from it. */
export class LiveSource implements Source {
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
    const trouble: Listener['trouble'] = (...what) => {
      clearInterval(this.#watch);
      listener.trouble(...what);
    };
    // It says something about every picture. Should it stop without an error, nobody would notice.
    let heard: number | null = null;
    this.#watch = setInterval(() => {
      if (heard !== null && this.clock.now() - heard > SILENCE) trouble('stuck');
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
      listener.framing(FRAMING[code] ?? 'ok');
    });
    sdk.on('error', (code, message) => {
      if (!PASSING.includes(code)) trouble(TROUBLE[code] ?? 'stuck', message);
    });
    try {
      // Left to itself, the SDK opens the camera, holds its brightness, colour and focus still while it
      // measures, and turns it off again. Only somebody who picked a camera gets that one instead, and
      // then all of that is up to the app.
      if (this.camera) {
        const stream = await pickedCamera(this.camera);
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

/** By its name, because every camera gets a new id each time the app starts. */
async function pickedCamera(name: string): Promise<MediaStream> {
  const devices = await navigator.mediaDevices.enumerateDevices();
  const found = devices.find(({ kind, label }) => kind === 'videoinput' && label === name);
  if (!found) throw new DOMException(`${name} isn't plugged in`, 'NotFoundError');
  return navigator.mediaDevices.getUserMedia({
    audio: false,
    video: {
      deviceId: { exact: found.deviceId },
      width: { ideal: 1280 },
      height: { ideal: 720 },
      frameRate: { ideal: 30 },
    },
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
