/** One point of the chest wave: seconds, then height. */
export type Point = [at: number, height: number];

/** One of Presage's own breathing rates: seconds, breaths a minute, confidence from 0 to 100. */
export type Rate = [at: number, perMinute: number, confidence: number];

/** Everything the camera told us. All times are seconds on one clock. */
export interface Signal {
  trace: Point[];
  rates: Rate[];
}

type Stamp = number | bigint | { toString(): string };

/** The part of a SmartSpectra metrics message this app reads. Timestamps are microseconds. */
export interface BreathingMessage {
  upperTrace?: { timestamp?: Stamp | null; value?: number | null }[] | null;
  rate?: { timestamp?: Stamp | null; value?: number | null; confidence?: number | null }[] | null;
}

/** Collects metrics messages into one signal, in time order, without repeats. */
export class SignalLog implements Signal {
  readonly trace: Point[] = [];
  readonly rates: Rate[] = [];
  #shift = Number.POSITIVE_INFINITY;

  /**
   * `now` is the moment the message arrived, in seconds. `ahead` is how far that clock is in front of the
   * one the message was stamped with.
   */
  add(message: BreathingMessage | null | undefined, now: number, ahead = 0): void {
    for (const p of message?.upperTrace ?? []) {
      const at = this.#clock(p.timestamp, now, ahead);
      if (at > (this.trace.at(-1)?.[0] ?? Number.NEGATIVE_INFINITY))
        this.trace.push([at, Number(p.value ?? 0)]);
    }
    for (const r of message?.rate ?? []) {
      const at = this.#clock(r.timestamp, now, ahead);
      if (at > (this.rates.at(-1)?.[0] ?? Number.NEGATIVE_INFINITY)) {
        this.rates.push([at, Number(r.value ?? 0), Number(r.confidence ?? 0)]);
      }
    }
  }

  /**
   * A stamp from the future, or from long ago, is from some clock nobody told this app about. Then the
   * quickest arrival so far lines the two up.
   */
  #clock(stamp: Stamp | null | undefined, now: number, ahead: number): number {
    const at = Number(stamp ?? 0) / 1e6 + ahead;
    if (at < now + 1 && at > now - 60) return at;
    this.#shift = Math.min(this.#shift, now - at);
    return at + this.#shift;
  }
}
