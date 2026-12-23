import type { Point } from './signal.ts';

/** Samples a second after the wave has been put on an even grid. */
const FPS = 30;
/** A breath has to rise and fall by this share of the recent swing. Smaller wobbles are ignored. */
const SWING = 0.3;
/** Two breaths can't be closer than this many seconds. */
const MIN_GAP = 1.4;

/**
 * The top of every breath in a chest wave, in seconds.
 *
 * One breath is one rise and one fall, so a top only counts once the chest has both risen and
 * fallen far enough, measured against how far it moved in the ten seconds either side.
 */
export function breathTops(trace: Point[]): number[] {
  const first = trace[0];
  const last = trace.at(-1);
  if (!first || !last || last[0] - first[0] < 5) return [];

  let wave = smooth(evenly(trace), 0.5 * FPS);
  const drift = smooth(wave, 10 * FPS);
  wave = wave.map((v, i) => v - (drift[i] as number));
  const swing = recentSwing(wave);

  const tops: number[] = [];
  let rising = false;
  let low = wave[0] as number;
  let high = low;
  let highAt = 0;
  for (let i = 0; i < wave.length; i++) {
    const v = wave[i] as number;
    const enough = SWING * (swing[i] as number);
    if (!rising) {
      if (v < low) low = v;
      if (v > low + enough) {
        rising = true;
        high = v;
        highAt = i;
      }
    }
    if (rising) {
      if (v > high) {
        high = v;
        highAt = i;
      }
      if (v < high - enough) {
        const at = first[0] + highAt / FPS;
        if (at - (tops.at(-1) ?? Number.NEGATIVE_INFINITY) >= MIN_GAP) tops.push(at);
        rising = false;
        low = v;
      }
    }
  }
  return tops;
}

/** The wave on an even grid, filled in with straight lines. */
function evenly(trace: Point[]): number[] {
  const start = (trace[0] as Point)[0];
  const n = Math.floor(((trace.at(-1) as Point)[0] - start) * FPS);
  const out: number[] = [];
  let j = 0;
  for (let i = 0; i < n; i++) {
    const at = start + i / FPS;
    while (j < trace.length - 2 && (trace[j + 1] as Point)[0] < at) j++;
    const [ta, va] = trace[j] as Point;
    const [tb, vb] = trace[Math.min(j + 1, trace.length - 1)] as Point;
    out.push(tb > ta ? va + (vb - va) * Math.min(1, Math.max(0, (at - ta) / (tb - ta))) : va);
  }
  return out;
}

/** A moving average, with the ends held level. */
function smooth(x: number[], width: number): number[] {
  const w = Math.max(1, Math.floor(width) | 1);
  const half = w >> 1;
  const at = (i: number) => x[Math.min(x.length - 1, Math.max(0, i))] ?? 0;
  let sum = 0;
  for (let i = -half; i <= half; i++) sum += at(i);
  return x.map((_, i) => {
    const mean = sum / w;
    sum += at(i + half + 1) - at(i - half);
    return mean;
  });
}

/** How far the chest moved in the ten seconds either side of each sample. */
function recentSwing(wave: number[]): number[] {
  const step = FPS / 2;
  const out: number[] = [];
  for (let i = 0; i < wave.length; i += step) {
    const near = wave.slice(Math.max(0, i - 10 * FPS), i + 10 * FPS).sort((a, b) => a - b);
    const at = (share: number) => near[Math.round(share * (near.length - 1))] as number;
    const swing = at(0.9) - at(0.1);
    for (let k = 0; k < step && out.length < wave.length; k++) out.push(swing);
  }
  return out;
}
