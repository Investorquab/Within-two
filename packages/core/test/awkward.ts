import type { Point, Rate, Signal } from '../src/index.ts';

/** Ways to breathe, or to sit, that make a count hard. */
export const KINDS = [
  'steady',
  'uneven',
  'sighs',
  'held',
  'shallow',
  'noisy',
  'fidgeting',
  'slow',
  'fast',
] as const;
export type Awkward = (typeof KINDS)[number];

/** Chance that comes out the same every time, so a bad minute can be looked at again. */
export function dice(seed: number) {
  let state = seed;
  const random = () => {
    state = (state * 1664525 + 1013904223) % 2 ** 32;
    return state / 2 ** 32;
  };
  return {
    random,
    between: (low: number, high: number) => low + (high - low) * random(),
    /** Mostly close to zero, now and then far from it. */
    normal: () => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random()),
  };
}

/** One made-up minute: what the camera would report, and how many breaths there really were. */
export function awkward(kind: Awkward, { random, between, normal }: ReturnType<typeof dice>) {
  const start = 1000;
  const from = start - 45;
  const to = start + 66;

  const perMinute = kind === 'fast' ? between(28, 48) : kind === 'slow' ? between(4, 9) : between(9, 28);
  const uneven = kind === 'uneven' ? between(0.2, 0.4) : between(0.03, 0.15);
  const breaths: { top: number; long: number; deep: number }[] = [];
  for (let top = from - 10; top < to + 10; ) {
    let long = (60 / perMinute) * Math.max(0.35, 1 + uneven * normal());
    let deep = Math.max(0.35, 1 + 0.2 * normal());
    if (kind === 'sighs' && random() < 0.08) {
      long *= 1.6;
      deep *= 2.4;
    }
    if (kind === 'held' && random() < 0.08) long += between(3, 9);
    if (kind === 'shallow' && random() < 0.3) deep *= between(0.25, 0.6);
    top += long;
    breaths.push({ top, long, deep });
  }
  const tops = breaths.map(({ top }) => top);

  // The chest rises a little faster than it falls. Everything else the camera picks up comes on top.
  const chest = (at: number) =>
    Math.max(
      0,
      ...breaths.map(({ top, long, deep }) => {
        const side = at <= top ? Math.min(0.42 * long, 2.4) : Math.min(0.55 * long, 3);
        const away = Math.abs(at - top) / side;
        return away < 1 ? (deep * (1 + Math.cos(Math.PI * away))) / 2 : 0;
      }),
    );
  const noise = kind === 'noisy' ? between(0.15, 0.45) : between(0.01, 0.08);
  const moves = Array.from({ length: kind === 'fidgeting' ? 1 + Math.floor(4 * random()) : 0 }, () => ({
    when: between(start, start + 60),
    far: 2.5 * normal(),
    long: between(0.05, 0.4),
  }));
  const [sway, swaying] = [between(0, 0.6), between(20, 60)];
  const trace: Point[] = [];
  let flicker = 0;
  for (let at = from; at <= to; at += 1 / 30) {
    flicker = 0.8 * flicker + 0.2 * normal();
    const moved = moves.reduce(
      (sum, move) => sum + move.far / (1 + Math.exp((move.when - at) / move.long)),
      0,
    );
    trace.push([at, chest(at) + 1.6 * noise * flicker + sway * Math.sin(at / swaying) + moved]);
  }

  // Presage's own rate looks back 30 seconds. In the real recordings it comes closest to the average of
  // every breath's own rate, which a pause hardly lowers. It's as far off here as its model card says.
  const off = 0.4 * normal();
  const rates: Rate[] = [];
  for (let at = start - 14; at <= to; at++) {
    const seen = tops.filter((top) => top > at - 30 && top <= at);
    const own = seen.slice(1).map((top, i) => 60 / (top - (seen[i] as number)));
    const rate = own.reduce((sum, perMinute) => sum + perMinute, 0) / (own.length || 1);
    rates.push([at, rate + off + 0.3 * normal(), 88]);
  }
  const signal: Signal = { trace, rates };
  return { signal, start, breaths: tops.filter((top) => top >= start && top < start + 60).length };
}
