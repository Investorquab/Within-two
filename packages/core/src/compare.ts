import type { CameraCount } from './camera.ts';

/**
 * The exam's rule is "within plus or minus two breaths" of the examiner.
 * The camera can be one breath out, so three apart is too close to call.
 */
export type Verdict = 'within' | 'only just' | 'too close' | 'outside' | 'lost count' | 'no answer';

export interface Compared {
  verdict: Verdict;
  /** Your number minus the camera's. Null when one of them is missing. */
  apart: number | null;
}

/** Your count of a minute, next to the camera's. */
export function compare(yours: number | null, camera: CameraCount): Compared {
  if (camera.unclear) return { verdict: 'no answer', apart: null };
  if (yours === null) return { verdict: 'lost count', apart: null };
  const apart = yours - camera.breaths.length;
  const far = Math.abs(apart);
  return {
    apart,
    verdict: far < 2 ? 'within' : far === 2 ? 'only just' : far === 3 ? 'too close' : 'outside',
  };
}

/** How many more breaths there were in the second minute. Null when either minute was unclear. */
export function change(first: CameraCount, second: CameraCount): number | null {
  if (first.unclear || second.unclear) return null;
  return second.breaths.length - first.breaths.length;
}

/** One breath either way could just be where the minute happened to start. */
export function changed(by: number): boolean {
  return Math.abs(by) >= 2;
}

/** What counting 15 seconds and multiplying by four gives, for each quarter of the minute. */
export function shortcut(breaths: number[]): number[] {
  return [0, 15, 30, 45].map((from) => 4 * breaths.filter((at) => at >= from && at < from + 15).length);
}
