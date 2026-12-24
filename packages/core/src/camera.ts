import { breathTops } from './breaths.ts';
import type { Rate, Signal } from './signal.ts';

export const MINUTE = 60;
/** Seconds of signal needed after the double chime, so the last breath can finish its fall. */
export const TAIL = 4;
/**
 * Presage's confidence, from 0 to 100. At 75 or more, its model card gives an average error of
 * 0.41 breaths a minute across 93 people.
 */
export const SURE = 75;
/** Presage looks at the last 30 seconds to work out a rate. */
const RATE_WINDOW = 30;
/** The marks and Presage's own rate have to agree this closely on average, in breaths a minute. */
export const AGREE = 1.5;
/** And the number of marks can be this far from the breaths Presage's own rate gives for the minute. */
export const MOST_APART = 2;
/** The longest hole in the wave that still leaves every breath visible. */
const LONGEST_HOLE = 1.5;

/** Why there is no grade. */
export type Unclear = 'dropped' | 'unsure' | 'disagree';

export interface CameraCount {
  /** Seconds from the start of the minute to each mark. There is one for every breath. */
  breaths: number[];
  /** Presage's own rate over the minute, or null if it was never sure. */
  rate: number | null;
  /** Null when the count can be trusted. */
  unclear: Unclear | null;
}

/**
 * What the camera made of one minute.
 *
 * The count is the breaths marked in the minute, so it always matches the marks on the dial.
 * It is only trusted when the wave has no holes, Presage was confident, and Presage's own
 * breathing rate, worked out separately, says the same about the rhythm and about the number.
 */
export function cameraCount(signal: Signal, start: number, seconds = MINUTE): CameraCount {
  const end = start + seconds;
  const tops = breathTops(signal.trace);
  const breaths = tops.filter((at) => at >= start && at < end).map((at) => at - start);

  const during = signal.rates.filter(
    ([at]) => at >= start + Math.min(RATE_WINDOW, seconds / 2) && at <= end + 1.5,
  );
  const sure = during.filter(([, , confidence]) => confidence >= SURE);
  const rate = mean(sure.map(([, perMinute]) => perMinute));
  const gap = mean(
    sure.flatMap(([at, perMinute]) => {
      const marked = rateOfMarks(tops, at);
      return marked === null ? [] : [marked - perMinute];
    }),
  );

  const due = expected(sure, start, seconds);

  let unclear: Unclear | null = null;
  if (longestHole(signal, start, end) > LONGEST_HOLE) unclear = 'dropped';
  else if (gap === null || due === null || sure.length < 0.8 * during.length) unclear = 'unsure';
  else if (Math.abs(gap) > AGREE || Math.abs(breaths.length - due) > MOST_APART) unclear = 'disagree';
  return { breaths, rate, unclear };
}

/**
 * How many breaths there should be, going by Presage's own rate for each half of the minute. Comparing
 * rates alone would miss breaths that left no mark at the very start or end: there, leaving one out
 * hardly changes the average gap between the others.
 */
function expected(sure: Rate[], start: number, seconds: number): number | null {
  const ends = seconds > RATE_WINDOW ? [start + RATE_WINDOW, start + seconds] : [start + seconds];
  const rates = ends.map((end) => {
    const nearest = [...sure].sort(([a], [b]) => Math.abs(a - end) - Math.abs(b - end)).slice(0, 3);
    return mean(nearest.map(([, perMinute]) => perMinute));
  });
  const perMinute = rates.includes(null) ? null : mean(rates as number[]);
  return perMinute === null ? null : (perMinute * seconds) / MINUTE;
}

/** Breaths a minute from the marks alone, over the same 30 seconds Presage used for its rate at `at`. */
function rateOfMarks(tops: number[], at: number): number | null {
  const seen = tops.filter((t) => t > at - RATE_WINDOW && t <= at);
  if (seen.length < 3) return null;
  return (60 * (seen.length - 1)) / ((seen.at(-1) as number) - (seen[0] as number));
}

const mean = (x: number[]): number | null => (x.length ? x.reduce((a, b) => a + b, 0) / x.length : null);

function longestHole(signal: Signal, start: number, end: number): number {
  const times = signal.trace.map(([at]) => at).filter((at) => at > start && at < end);
  let last = start;
  let longest = 0;
  for (const at of [...times, end]) {
    longest = Math.max(longest, at - last);
    last = at;
  }
  return longest;
}
