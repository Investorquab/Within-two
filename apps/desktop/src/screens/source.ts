import type { BreathingMessage } from '@within-two/core';

/** What the camera software says about the picture. */
export type Framing =
  | 'ok'
  | 'no face'
  | 'two faces'
  | 'off centre'
  | 'too close'
  | 'too far'
  | 'too high'
  | 'too low'
  | 'turned away'
  | 'too dark'
  | 'too bright'
  | 'no chest'
  | 'settling'
  | 'slow'
  | 'moving';

/** Something that stops the session until somebody does something about it. */
export type Trouble =
  | 'no camera'
  | 'camera busy'
  | 'camera blocked'
  | 'too slow'
  | 'key refused'
  | 'no credit'
  | 'offline'
  | 'stuck';

export interface Listener {
  /** The live picture, as soon as the camera is on. */
  picture(stream: MediaStream): void;
  /** `ahead` is how far this app's clock is in front of the one the message was stamped with, in seconds. */
  breathing(message: BreathingMessage | null | undefined, ahead?: number): void;
  framing(framing: Framing): void;
  trouble(trouble: Trouble, detail?: string): void;
}

/** Where the picture and the signal come from: a camera and the SmartSpectra SDK, or the demo. */
export interface Source {
  start(listener: Listener): Promise<void>;
  /** Turns the camera off. Safe to call more than once. */
  stop(): Promise<void>;
  /** Told when each minute begins. Only the demo cares. */
  minute?(index: number): void;
}

/** Seconds since 1970, like the SDK's stamps. */
export interface Clock {
  now(): number;
}

/**
 * Set once and then only ever forward, second by second. Windows can correct its own clock in the
 * middle of a minute, and that minute would be shorter or longer than the learner's. The demo's clock
 * can run faster.
 */
export function makeClock(speed = 1): Clock {
  const from = Date.now() / 1000;
  const began = performance.now();
  return { now: () => from + ((performance.now() - began) / 1000) * speed };
}
