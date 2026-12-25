import { cameraCount, chestLine, heightAt, MINUTE } from '@within-two/core';
import type { Recording } from '@within-two/core/recording';
import type { Round } from './clips.ts';

/** Whose session it is: one of the two published ones, with two minutes and more that get an answer. */
export const WHOSE = 'CrossRoads';
/**
 * Where a minute of it can begin, in seconds. None of these cuts a breath in half at either end, every breath
 * is deep enough to see, and the app counts as many as anybody can by eye.
 */
export const BEGINNINGS = [134, 136, 140, 149, 159];

/** How far the drawn chest moves for them. */
const DEPTH = 1.2;

/** A minute that somebody really breathed, as Presage measured it. Another one than last time. */
export function realRound(recordings: Recording[], last?: Round, random = Math.random): Round {
  const { signal } = recordings.find(({ name }) => name === WHOSE) as Recording;
  const others = BEGINNINGS.filter((from) => from !== last?.real?.from);
  const from = others[Math.floor(random() * others.length)] as number;
  const start = (signal.trace[0]?.[0] ?? 0) + from;
  const { breaths, rate } = cameraCount(signal, start);
  const wave = chestLine(signal.trace, start, start + MINUTE);
  return {
    marks: breaths,
    chest: (at) => DEPTH * heightAt(wave, at),
    real: { from, wave, rate: rate as number },
  };
}
