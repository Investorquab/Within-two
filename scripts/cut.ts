import { breathTops, cameraCount, type Signal } from '@within-two/core';

/** The stretch of a film to show, and the breaths in it. All in seconds, the breaths counted from the start. */
export interface Cut {
  start: number;
  breaths: number[];
  /** Presage's own breathing rate over the stretch. */
  rate: number;
}

/** How far down the chest has to be where a clip begins and ends, from 0 to 1. */
const DOWN = 0.85;

/**
 * Finds the best stretch of a film. The camera has to be sure of it, and it has to begin and end
 * between two breaths, so nobody can argue about half a breath at the edge.
 */
export function chooseCut(signal: Signal, seconds: number, after = 0): Cut | null {
  const tops = breathTops(signal.trace);
  const starts: { start: number; down: number }[] = [];
  for (let start = after; start + seconds < (tops.at(-1) ?? 0); start += 0.1) {
    const down = Math.min(downAt(signal, tops, start), downAt(signal, tops, start + seconds));
    if (down > DOWN) starts.push({ start, down });
  }
  for (const { start } of starts.sort((a, b) => b.down - a.down)) {
    const { breaths, rate, unclear } = cameraCount(signal, start, seconds);
    if (!unclear && rate !== null) return { start, breaths, rate };
  }
  return null;
}

/** How far down the chest is at a moment: 1 at the bottom between two breaths, 0 at the top of one. */
function downAt({ trace }: Signal, tops: number[], at: number): number {
  const before = tops.findLast((top) => top <= at);
  const next = tops.find((top) => top > at);
  if (before === undefined || next === undefined) return 0;
  const between = trace.filter(([time]) => time >= before - 0.1 && time <= next + 0.1);
  const heights = between.map(([, height]) => height);
  const now = between.reduce((a, b) => (Math.abs(b[0] - at) < Math.abs(a[0] - at) ? b : a));
  const low = Math.min(...heights);
  // The lower of the two tops, so a shallow breath next to a deep one still counts.
  const highest = (from: number, to: number) =>
    Math.max(...between.filter(([time]) => time >= from && time <= to).map(([, height]) => height));
  const high = Math.min(highest(before - 0.1, before + 0.1), highest(next - 0.1, next + 0.1));
  return high > low ? (high - now[1]) / (high - low) : 0;
}

export interface Size {
  width: number;
  height: number;
}

/** Where a face is at one moment: its middle and its lowest point, as shares of the picture or as pixels. */
export interface Face {
  at: number;
  middle: number;
  chin: number;
}

/** All the cut needs from Presage's points on a face. What the face looks like isn't kept. */
export function whereabouts(at: number, points: { x: number; y: number }[]): Face | null {
  if (!points.length) return null;
  const middle = points.reduce((sum, { x }) => sum + x, 0) / points.length;
  return { at, middle, chin: Math.max(...points.map(({ y }) => y)) };
}

/** A square part of the picture, in whole pixels. */
export interface Square {
  x: number;
  y: number;
  size: number;
}

/** A smaller square than this would look like a smudge inside the watch. */
const SMALLEST = 240;

/**
 * The square below the chin, in the middle of the person. It starts under the lowest the chin ever
 * gets, so no face ends up on the web page.
 */
export function belowChin(faces: Face[], { width, height }: Size): Square {
  if (!faces.length) throw new Error('Presage found no face in this part of the film.');
  const pixels = faces.some(({ middle, chin }) => middle > 2 || chin > 2);
  const [across, down] = pixels ? [1, 1] : [width, height];
  const chin = down * Math.max(...faces.map((face) => face.chin));
  // Films need even numbers of pixels.
  const even = (n: number) => 2 * Math.floor(n / 2);
  const y = even(chin + 0.03 * height) + 2;
  const size = even(Math.min(height - y, width));
  if (size < SMALLEST) {
    throw new Error(
      `Only ${Math.max(0, height - y)} pixels are left below the chin. Film from further away.`,
    );
  }
  const middles = faces.map((face) => across * face.middle).sort((a, b) => a - b);
  const middle = middles[middles.length >> 1] as number;
  return { x: even(Math.min(width - size, Math.max(0, middle - size / 2))), y, size };
}
