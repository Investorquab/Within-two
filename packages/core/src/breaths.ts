import type { Point } from './signal.ts';

/** Samples a second after the wave has been put on an even grid. */
const FPS = 30;
/** A breath has to rise and fall by this share of the recent swing. Smaller wobbles are ignored. */
const SWING = 0.3;
/** Two breaths can't be closer than this many seconds. */
const MIN_GAP = 1.4;
/** A gap this many times the usual one has probably lost a breath, and gets a second look. */
const LONG = 1.66;

/**
 * The top of every wave in the chest's movement, in seconds. There is one for each breath.
 *
 * With some cameras the SDK's wave comes out upside down, and a top is then the end of a breath out.
 * That doesn't change how many there are, but nothing on screen may say where in a breath a mark sits.
 */
export function breathTops(trace: Point[]): number[] {
  const first = trace[0];
  const last = trace.at(-1);
  if (!first || !last || last[0] - first[0] < 5) return [];

  const calm = smooth(evenly(trace), 0.5 * FPS);
  const wave = level(calm);
  const swing = recentSwing(wave);
  const clear = tops(wave, swing, SWING);
  // Taking out the drift leaves a hump where somebody held their breath, so this looks at the wave before that.
  const faint = tops(calm, swing, SWING / 2);
  return [...clear, ...missed(clear, faint)].sort((a, b) => a - b).map((i) => first[0] + i / FPS);
}

/**
 * Where the tops are. One breath is one rise and one fall, so a top only counts once the chest has both
 * risen and fallen far enough, measured against how far it moved in the ten seconds either side.
 */
function tops(wave: number[], swing: number[], share: number): number[] {
  const found: number[] = [];
  let rising = false;
  let low = wave[0] as number;
  let high = low;
  let highAt = 0;
  for (let i = 0; i < wave.length; i++) {
    const v = wave[i] as number;
    const enough = share * (swing[i] as number);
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
        if (highAt - (found.at(-1) ?? Number.NEGATIVE_INFINITY) >= MIN_GAP * FPS) found.push(highAt);
        rising = false;
        low = v;
      }
    }
  }
  return found;
}

/**
 * Breaths too shallow to stand out next to a deep one. Heart beat detectors have the same problem, and
 * this is their answer (Pan and Tompkins, 1985): where a gap is much longer than usual, look again with
 * half the threshold. What turns up only counts if it fills the gap at the usual pace, so that nobody
 * who holds their breath is given breaths they didn't take.
 */
function missed(clear: number[], faint: number[]): number[] {
  const gaps = clear.slice(1).map((at, i) => at - (clear[i] as number));
  return gaps.flatMap((gap, i) => {
    const near = gaps.slice(Math.max(0, i - 4), i + 5).sort((a, b) => a - b);
    const usual = near[(near.length - 1) >> 1] as number;
    if (gap < LONG * usual) return [];
    const from = (clear[i] as number) + usual / 2;
    const inside = faint.filter((at) => at > from && at < from + gap - usual);
    return inside.length === Math.round(gap / usual) - 1 ? inside : [];
  });
}

/** Points a second in a line that is only looked at. */
const DRAWN = 10;

/**
 * The chest's movement as a line to draw. Seconds count from `from`, and heights run from 0 to 1, where
 * a sigh may stick out a little. A `live` line keeps its slow drift: taking that out needs the seconds
 * that haven't happened yet.
 */
export function chestLine(trace: Point[], from: number, to: number, live = false): Point[] {
  const first = trace[0]?.[0];
  if (first === undefined) return [];
  const calm = smooth(evenly(trace), 0.5 * FPS);
  const line = (live ? calm : level(calm))
    .map((height, i): Point => [first + i / FPS - from, height])
    .filter(([at], i) => i % (FPS / DRAWN) === 0 && at >= 0 && at <= to - from);
  const heights = line.map(([, height]) => height).sort((a, b) => a - b);
  const share = (part: number) => heights[Math.round(part * (heights.length - 1))] ?? 0;
  const low = share(0.05);
  const range = share(0.95) - low || 1;
  return line.map(([at, height]) => [at, Math.min(1.2, Math.max(-0.2, (height - low) / range))]);
}

/** How high that line is at a second between its points. */
export function heightAt(line: Point[], at: number): number {
  const next = line.findIndex(([second]) => second > at);
  const [to, high] = line.at(next) ?? [0, 0];
  const [from, low] = line[next - 1] ?? [to, high];
  return to > from ? low + ((high - low) * (at - from)) / (to - from) : high;
}

/** Takes out the slow drift of somebody sinking into a chair. */
function level(wave: number[]): number[] {
  const drift = smooth(wave, 10 * FPS);
  return wave.map((height, i) => height - (drift[i] as number));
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
