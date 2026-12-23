import { decodeMetrics } from '@smartspectra/node-sdk/messages';
import { SmartSpectraErrorCode, SmartSpectraSDK, ValidationCode } from '@smartspectra/node-sdk/renderer';
import type { BreathingMessage } from '@within-two/core';
import type { Framing, Listener, Source, Trouble } from './source.ts';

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
};

/** Single frames that went wrong. If enough are lost, the minute shows a hole and gets no grade. */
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

/** The webcam, with the SmartSpectra SDK measuring breathing from it. */
export class LiveSource implements Source {
  #stream: MediaStream | null = null;
  #sdk: SmartSpectraSDK | null = null;
  #stopped = false;

  constructor(private readonly camera: string | null) {}

  async start(listener: Listener): Promise<void> {
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          width: { ideal: 1280 },
          height: { ideal: 720 },
          frameRate: { ideal: 30 },
          ...(this.camera ? { deviceId: { exact: this.camera } } : {}),
        },
      });
    } catch (error) {
      const { name, message } = error as DOMException;
      listener.trouble(CAMERA_TROUBLE[name] ?? 'stuck', message);
      return;
    }
    this.#stream = stream;
    // Stop was pressed while the camera was still coming on.
    if (this.#stopped) return this.stop();
    listener.picture(stream);
    stream.getVideoTracks()[0]?.addEventListener('ended', () => listener.trouble('no camera'));

    // The key is not here: the main process adds it on the way to the SDK (see src/main/sdk.ts).
    const sdk = new SmartSpectraSDK({ enableTelemetry: false });
    this.#sdk = sdk;
    sdk.on('metrics', (buffer) => listener.breathing(decodeMetrics(buffer).breathing as BreathingMessage));
    sdk.on('validationStatus', (code) => listener.framing(FRAMING[code] ?? 'ok'));
    sdk.on('error', (code, message) => {
      if (code === SmartSpectraErrorCode.kSustainedLowFrameRate) listener.framing('slow');
      else if (!PASSING.includes(code)) listener.trouble(TROUBLE[code] ?? 'stuck', message);
    });
    sdk.useMediaStream(stream);
    try {
      await sdk.start();
    } catch (error) {
      const { code, message } = error as { code: unknown; message: string };
      if (code !== 'SMARTSPECTRA_DESTROYED') listener.trouble(TROUBLE[Number(code)] ?? 'stuck', message);
    }
  }

  async stop(): Promise<void> {
    this.#stopped = true;
    this.#sdk?.destroy();
    this.#sdk = null;
    for (const track of this.#stream?.getTracks() ?? []) track.stop();
    this.#stream = null;
  }
}
