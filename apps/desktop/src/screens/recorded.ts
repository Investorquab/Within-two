import { type BreathingMessage, chestLine, heightAt } from '@within-two/core';
import { type Recording, recordings } from '@within-two/core/recording';
import { type Film, filmDrawing } from './drawing.ts';
import type { Clock, Listener, Source } from './source.ts';

/** Whose session it plays, and from which second. Presage was sure of all its readings from there on. */
export const WHOSE = 'CrossRoads';
const BEGIN = 124.5;
/**
 * Until the minute begins it goes round between these two seconds. The chest is at the same height at both
 * and moves the same way, so nothing jumps. From anywhere in between, a minute fits and gets an answer.
 */
const ROUND: [from: number, to: number] = [130.1, 172.05];
/** Where the recording ends. */
const END = 235.2;
/** How far the drawn chest moves with it. */
export const DEPTH = 1.2;

/**
 * The demo for somebody on their own: a session that another person really had with the SmartSpectra SDK and
 * published. The app hears it as if a camera were on, and the drawn person's chest moves with it.
 */
export class RecordedSource implements Source {
  readonly #signal = (recordings().find(({ name }) => name === WHOSE) as Recording).signal;
  readonly #first = this.#signal.trace[0]?.[0] ?? 0;
  /** What the clock said at second 0 of the recording. */
  #zero: number;
  #sentTo: number;
  #begun = false;
  #stopped = false;
  #film: Film | null = null;
  #timer: ReturnType<typeof setInterval> | undefined;

  constructor(private readonly clock: Clock) {
    this.#sentTo = clock.now();
    this.#zero = this.#sentTo - BEGIN;
  }

  async start(listener: Listener): Promise<void> {
    const line = chestLine(this.#signal.trace, this.#first, this.#first + END);
    const film = await filmDrawing(() => DEPTH * heightAt(line, this.clock.now() - this.#zero));
    if (this.#stopped) return film.stop();
    this.#film = film;
    this.#sentTo = this.clock.now();
    this.#zero = this.#sentTo - BEGIN;
    listener.picture(film.stream);
    this.#timer = setInterval(() => this.#send(listener), 100);
  }

  async stop(): Promise<void> {
    this.#stopped = true;
    clearInterval(this.#timer);
    this.#film?.stop();
    this.#film = null;
  }

  minute(): void {
    this.#begun = true;
  }

  #send(listener: Listener): void {
    listener.framing('ok');
    const now = this.clock.now();
    while (this.#sentTo < now) {
      const last = this.#begun ? END : ROUND[1];
      const to = Math.min(now, this.#zero + last);
      listener.breathing(this.#between(this.#sentTo, to));
      this.#sentTo = Math.max(this.#sentTo, to);
      if (to < now) this.#zero += last - ROUND[0];
    }
  }

  /** What Presage said between two moments, stamped as if it were saying it now. */
  #between(from: number, to: number): BreathingMessage {
    const later = this.#zero - this.#first;
    const inside = ([at]: [at: number, ...rest: number[]]) => at + later > from && at + later <= to;
    return {
      upperTrace: this.#signal.trace
        .filter(inside)
        .map(([at, value]) => ({ timestamp: (at + later) * 1e6, value })),
      rate: this.#signal.rates
        .filter(inside)
        .map(([at, value, confidence]) => ({ timestamp: (at + later) * 1e6, value, confidence })),
    };
  }
}
