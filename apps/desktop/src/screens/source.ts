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

/** Where the picture and the signal come from: a camera and the SmartSpectra SDK, or one of the demos. */
export interface Source {
  start(listener: Listener): Promise<void>;
  /** Turns the camera off. Safe to call more than once. */
  stop(): Promise<void>;
  /** Told once the signal has been clear. */
  clear?(): void;
  /** Told when each minute begins. */
  minute?(index: number): void;
}

/** Seconds since 1970, like the SDK's stamps. */
export interface Clock {
  now(): number;
  /** Races ahead to a moment, and then goes on as before. Nobody asks for that but the demos. */
  hurry(to: number): void;
}

/** How many times faster it goes while it hurries. A whole minute then takes two seconds. */
const HURRY = 30;

/**
 * Set once and then only ever forward, second by second. Windows can correct its own clock in the
 * middle of a minute, and that minute would be shorter or longer than the learner's. The demo's clock
 * can run faster.
 */
export function makeClock(speed = 1): Clock {
  let from = Date.now() / 1000;
  let began = performance.now();
  let target = 0;
  const now = (): number => {
    const gone = (performance.now() - began) / 1000;
    if (!target) return from + gone * speed;
    const at = from + gone * HURRY;
    if (at < target) return at;
    began += ((target - from) / HURRY) * 1000;
    from = target;
    target = 0;
    return now();
  };
  return {
    now,
    hurry: (to) => {
      from = now();
      began = performance.now();
      target = Math.max(from, to);
    },
  };
}
