import type { Point, Rate, Signal } from '../src/index.ts';

/** A made-up chest wave: one hump per breath, with its top at each given second. */
export function wave(tops: number[], { from = 0, to = 100, noise = 0, drift = 0, size = 1 } = {}): Point[] {
  const out: Point[] = [];
  let seed = 7;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647 - 0.5;
  };
  for (let at = from; at <= to; at += 1 / 30) {
    const after = tops.findIndex((t) => t > at);
    const right = after === -1 ? (tops.at(-1) as number) + 4 : (tops[after] as number);
    const left = after === -1 ? (tops.at(-1) as number) : (tops[after - 1] ?? right - 4);
    const phase = (at - left) / (right - left);
    out.push([at, size * Math.cos(2 * Math.PI * phase) + noise * random() + drift * at]);
  }
  return out;
}

/** Tops every `gap` seconds. */
export const every = (gap: number, { from = 1, to = 99 } = {}): number[] => {
  const out: number[] = [];
  for (let at = from; at <= to; at += gap) out.push(at);
  return out;
};

export const rates = (perMinute: number, confidence = 90, { from = 0, to = 100 } = {}): Rate[] =>
  Array.from({ length: to - from }, (_, i) => [from + i, perMinute, confidence]);

export const steady = (gap: number, confidence = 90): Signal => ({
  trace: wave(every(gap)),
  rates: rates(60 / gap, confidence),
});
