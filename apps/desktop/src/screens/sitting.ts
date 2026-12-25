import {
  type Action,
  begin,
  type CameraCount,
  cameraCount,
  chestLine,
  isOpen,
  type Kind,
  MINUTE,
  minutesIn,
  next,
  type Point,
  type Session,
  SignalLog,
  SURE,
} from '@within-two/core';
import type { Chimes } from '@within-two/ui';
import type { Take } from './recorder.ts';
import type { Clock, Framing, Source, Trouble } from './source.ts';

/** Seconds to wait for a clear signal before offering to carry on without one. */
export const PATIENCE = 90;
/** Seconds without a face before a minute is thrown away. */
const GONE = 3;
/** Seconds without anyone touching anything before the session ends by itself. */
export const IDLE = 300;
/** Seconds a clear picture may be wrong before the screen says so, so that it doesn't flicker. */
const GLANCE = 1.5;
/** Confident readings in a row that count as a clear signal. */
const STEADY = 3;
/** Whether a picture will do when Presage is sure. On a slow computer it is, although the SDK says "slow". */
const fine = (framing: Framing) => framing === 'ok' || framing === 'slow';
/** Signal needed after a minute so its last breath can finish, and how long to wait for it at most. */
const TAIL = 3;
const LONGEST_TAIL = 8;
/** How much of the live line is shown, in seconds, and the longest hole in it before it begins again. */
const LIVE = 50;
const HOLE = 1;

/** What the screens draw. */
export interface View {
  session: Session;
  now: number;
  picture: MediaStream | null;
  framing: Framing;
  trouble: { what: Trouble; detail?: string } | null;
  /** Whether a minute can start: a clear signal, or enough waiting to go ahead without one. */
  ready: 'no' | 'clear' | 'anyway';
  /** When the wait for a clear signal began. */
  waitingSince: number;
  /** The chest's movement right now, for somebody on their own. Seconds count from `waitingSince`. */
  live: Point[];
  /** The camera's count for each finished minute, once its signal is in. */
  seen: CameraCount[];
  /** The chest's movement in each of those minutes. */
  waves: Point[][];
  takes: (Take | null)[];
  /** The end of the last minute was skipped, so nobody can have counted it. Only in a demo. */
  skipped: boolean;
}

interface Parts {
  source: () => Source;
  recorder: {
    takes: (Take | null)[];
    start(stream: MediaStream, index: number): void;
    stop(): void;
    drop(index: number): void;
    dropAll(): void;
  };
  chimes: Chimes;
  clock: Clock;
  /** Seconds on that clock before an untouched session ends by itself. */
  idle?: number;
}

/** Runs one session: turns the camera on and off, keeps time, and works out each count. */
export class Sitting {
  #session: Session;
  #source: Source | null = null;
  #log = new SignalLog();
  #picture: MediaStream | null = null;
  #framing: Framing = 'settling';
  #trouble: View['trouble'] = null;
  #seen: CameraCount[] = [];
  #waves: Point[][] = [];
  #waitingSince: number;
  /** When the camera was last turned on. */
  #onSince = 0;
  #wasClear = false;
  #skipped = false;
  #goneSince: number | null = null;
  #wrongSince: number | null = null;
  #touched: number;
  /** The turn before this one. */
  #ticked: number;
  #listeners = new Set<() => void>();
  #view: View;

  constructor(
    kind: Kind,
    private readonly parts: Parts,
  ) {
    this.#session = begin(kind);
    this.#touched = this.#waitingSince = this.#ticked = parts.clock.now();
    this.#view = this.#look();
  }

  readonly view = (): View => this.#view;

  readonly subscribe = (listener: () => void): (() => void) => {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  };

  /** Somebody pressed or moved something, so this isn't an empty room. */
  touch(): void {
    this.#touched = this.parts.clock.now();
  }

  act(action: Action): void {
    const before = this.#session;
    const after = next(before, action);
    if (after === before) return;
    this.#session = after;
    this.touch();
    this.#entered(before, after);
    this.#publish();
  }

  start(): void {
    this.act({ do: 'start', at: this.parts.clock.now() });
  }

  /** Lets the rest of a demo's minute go by in a moment. There is no video of it to watch back. */
  skip(): void {
    const { step, minutes } = this.#session;
    const minute = minutes.at(-1);
    if (step !== 'minute' || !minute) return;
    this.#skipped = true;
    this.parts.recorder.drop(minutes.length - 1);
    this.parts.clock.hurry(minute.start + MINUTE);
    this.#publish();
  }

  /** Turns the camera on again after something went wrong. */
  async retry(): Promise<void> {
    this.touch();
    await this.#turnOff();
    this.#turnOn();
    this.#publish();
  }

  /** Called several times a second while a session is on screen. */
  tick(): void {
    const { minutes, step } = this.#session;
    const now = this.parts.clock.now();
    const minute = minutes.at(-1);

    if (step === 'minute' && minute) {
      if (this.#goneSince !== null && now - this.#goneSince >= GONE) this.act({ do: 'left' });
      else if (now >= minute.start + MINUTE) this.act({ do: 'time up' });
    } else if (isOpen(step) && now - this.#touched > (this.parts.idle ?? IDLE)) {
      this.act({ do: 'stop', by: 'waiting' });
    }
    this.#countFinished(now);
    this.#ticked = now;
    this.#publish();
  }

  /** Leaves nothing behind: camera off, video and signal gone. */
  close(): void {
    void this.#turnOff();
    this.parts.recorder.dropAll();
    this.parts.chimes.close();
    this.#log = new SignalLog();
    this.#waves = [];
  }

  #entered(before: Session, after: Session): void {
    const index = after.minutes.length - 1;
    if (before.step === 'agree' && after.step === 'check') this.#turnOn();
    if (after.step === 'minute') {
      // Quietly. The learner pressed the button, and a chime would tell the other person when.
      this.#goneSince = null;
      this.#skipped = false;
      this.#source?.minute?.(index);
      if (this.#picture) this.parts.recorder.start(this.#picture, index);
    }
    if (before.step === 'minute' && after.step === 'count') {
      this.parts.chimes.ring(2);
      this.parts.recorder.stop();
    }
    if (before.step === 'minute' && after.left) {
      // They're counting and not looking at the screen, so they wouldn't notice without a sound.
      this.parts.chimes.ring(1);
      this.parts.recorder.drop(before.minutes.length - 1);
    }
    if (after.step === 'check' || after.step === 'tell') this.#wait();
    // Only the minute still needed it, however that ended.
    if (this.#trouble && after.step !== 'minute') void this.#turnOff();
    if (!isOpen(after.step)) this.close();
  }

  #wait(): void {
    this.#waitingSince = this.parts.clock.now();
    this.#wasClear = false;
  }

  #countFinished(now: number): void {
    const { minutes, step, kind } = this.#session;
    if (!isOpen(step)) return;
    const minute = minutes[this.#seen.length];
    if (!minute) return;
    const end = minute.start + MINUTE;
    const heardTo = this.#log.trace.at(-1)?.[0] ?? 0;
    // Out of time only if it already was a turn ago. After a pause, the signal may still be waiting.
    const more = !this.#trouble && heardTo < end + TAIL && this.#ticked < end + LONGEST_TAIL;
    if (now < end || more) return;
    this.#seen.push(cameraCount(this.#log, minute.start));
    this.#waves.push(chestLine(this.#log.trace, minute.start, end));
    if (this.#seen.length === minutesIn(kind)) void this.#turnOff();
  }

  #turnOn(): void {
    const source = this.parts.source();
    this.#source = source;
    this.#trouble = null;
    this.#framing = 'settling';
    this.#onSince = this.parts.clock.now();
    this.#wait();
    // A source that has been replaced or stopped may still have something to say.
    const current = <A extends unknown[]>(hear: (...args: A) => void) => {
      return (...args: A) => {
        if (this.#source === source) hear(...args);
      };
    };
    const trouble = current((what: Trouble, detail?: string) => {
      this.#trouble = { what, detail };
      // Nothing is measured any more, so nobody has to be on camera. A minute that has begun runs
      // out first: they are counting, and can still watch it back.
      if (this.#session.step !== 'minute') void this.#turnOff();
    });
    const started = source.start({
      picture: current((stream) => {
        this.#picture = stream;
      }),
      breathing: current((message, ahead) => this.#log.add(message, this.parts.clock.now(), ahead)),
      framing: current((framing) => {
        const now = this.parts.clock.now();
        this.#framing = framing;
        this.#goneSince = framing === 'no face' ? (this.#goneSince ?? now) : null;
        this.#wrongSince = fine(framing) ? null : (this.#wrongSince ?? now);
      }),
      trouble,
    });
    started.catch((error: unknown) => trouble('stuck', String(error)));
  }

  async #turnOff(): Promise<void> {
    const source = this.#source;
    this.#source = null;
    this.#picture = null;
    this.#goneSince = null;
    await source?.stop();
  }

  #ready(now: number): View['ready'] {
    if (this.#trouble) return 'no';
    // What was heard before the camera went off and on again says nothing about now.
    const heard = this.#log.rates.filter(([at]) => at >= this.#onSince && now - at < 10).slice(-STEADY);
    const steady = heard.length === STEADY && heard.every(([, , sure]) => sure >= SURE);
    if (steady && fine(this.#framing) && !this.#wasClear) {
      this.#wasClear = true;
      this.#source?.clear?.();
    }
    if (this.#wasClear && now - (this.#wrongSince ?? now) < GLANCE) return 'clear';
    return now - this.#waitingSince > PATIENCE ? 'anyway' : 'no';
  }

  /**
   * What the camera sees before a minute. Only for somebody on their own: with two people, the one on
   * camera faces the screen, and a line that moves with their chest would tell them what is measured.
   */
  #live(now: number): Point[] {
    const { kind, step } = this.#session;
    const { trace } = this.#log;
    const time = (i: number) => trace[i]?.[0] ?? Number.NEGATIVE_INFINITY;
    let from = trace.length - 1;
    if (kind !== 'yourself' || step !== 'check' || now - time(from) > 2 * HOLE) return [];
    while (time(from) - time(from - 1) < HOLE && now - time(from - 1) < LIVE) from--;
    return chestLine(trace.slice(from), this.#waitingSince, now, true);
  }

  #look(): View {
    const now = this.parts.clock.now();
    return {
      session: this.#session,
      now,
      picture: this.#picture,
      framing: this.#framing,
      trouble: this.#trouble,
      ready: this.#ready(now),
      waitingSince: this.#waitingSince,
      live: this.#live(now),
      seen: [...this.#seen],
      waves: [...this.#waves],
      takes: [...this.parts.recorder.takes],
      skipped: this.#skipped,
    };
  }

  #publish(): void {
    this.#view = this.#look();
    for (const listener of this.#listeners) listener();
  }
}
