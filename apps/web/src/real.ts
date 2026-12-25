import { cameraCount, chestLine, heightAt, MINUTE } from '@within-two/core';
import type { Recording } from '@within-two/core/recording';
import { type Jumper, MOSS } from '@within-two/ui';
import type { Round } from './clips.ts';

interface Person {
  /** Whose published session it is. */
  name: string;
  /**
   * Where a minute of it can begin, in seconds. None of these cuts a breath in half at either end, every
   * breath can be seen, and the app counts as many as anybody can by eye.
   */
  beginnings: number[];
  /** What the drawing wears for them. */
  jumper?: Jumper;
}

/** They take turns, so it isn't the same number again: the first has 19 or 20 breaths in a minute, the second 17. */
export const PEOPLE: [Person, Person] = [
  { name: 'CrossRoads', beginnings: [134, 136, 140, 149, 159] },
  { name: 'Glassbreath', beginnings: [7, 11], jumper: MOSS },
];

/** How far the drawn chest moves for them. */
const DEPTH = 1.2;

/** A minute that somebody really breathed, as Presage measured it. Somebody else than last time. */
export function realRound(recordings: Recording[], last?: Round, random = Math.random): Round {
  const { name, beginnings, jumper } = PEOPLE[last?.real?.whose === PEOPLE[0].name ? 1 : 0];
  const { signal } = recordings.find((one) => one.name === name) as Recording;
  const from = beginnings[Math.floor(random() * beginnings.length)] as number;
  const start = (signal.trace[0]?.[0] ?? 0) + from;
  const { breaths, rate } = cameraCount(signal, start);
  const wave = chestLine(signal.trace, start, start + MINUTE);
  return {
    marks: breaths,
    chest: (at) => DEPTH * heightAt(wave, at),
    jumper,
    real: { whose: name, from, wave, rate: rate as number },
  };
}
