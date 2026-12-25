import type { Point } from '@within-two/core';
import { chestAt, type Jumper, MOSS } from '@within-two/ui';

/** Something to count: a drawn person, and how they breathe. */
export interface Clip {
  seconds: number;
  /** The fewest and the most breaths there can be. */
  breaths: [fewest: number, most: number];
  /** How much the time between them varies. At 0 they'd all be the same length. */
  uneven: number;
  /** What the visitor is told before it starts. */
  intro: string;
  /** What the button to the next one says. */
  next?: string;
  /** How far the chest moves, from 0 to 1. */
  depth: number;
  jumper?: Jumper;
}

export const CLIPS: [Clip, ...Clip[]] = [
  {
    seconds: 20,
    breaths: [4, 6],
    uneven: 0.08,
    intro: 'Watch my chest for 20 seconds. One rise and one fall is one breath.',
    next: 'Try a harder one',
    depth: 1,
  },
  {
    seconds: 20,
    breaths: [5, 7],
    uneven: 0.4,
    intro: 'Same again, but breathing less deeply and much less evenly.',
    next: 'Try the full minute',
    depth: 0.38,
    jumper: MOSS,
  },
  // Made up as well, but only if the recording of a real person (see real.ts) doesn't come through.
  {
    seconds: 60,
    breaths: [13, 19],
    uneven: 0.25,
    intro: 'The real thing: a full minute, like the exam. This time you may be up to two out.',
    depth: 0.7,
  },
];

/** One go at a clip. */
export interface Round {
  /** The second at which every breath gets its mark. */
  marks: number[];
  /** How far the chest has moved at a second. */
  chest: (at: number) => number;
  jumper?: Jumper;
  /** Only when somebody really breathed like this. */
  real?: {
    whose: string;
    /** The second of their recording it begins at. */
    from: number;
    /** The chest's movement, as a line to draw. */
    wave: Point[];
    /** Presage's own rate, in breaths a minute. */
    rate: number;
  };
}

/** Breathing made up for a clip. New every time, so the last round doesn't give this one away. */
export function madeUp(clip: Clip): Round {
  const marks = breathe(clip);
  return { marks, chest: (at) => clip.depth * chestAt(marks, at), jumper: clip.jumper };
}

/** The first breath starts with the clock and the last one ends with it, so none is cut in half. */
const EDGE = 2;
/** Seconds between two breaths, at least. */
const SHORTEST = 2.1;

/** The second at the top of each breath. */
export function breathe({ seconds, breaths, uneven }: Clip, random = Math.random): number[] {
  const [fewest, most] = breaths;
  const between = fewest + Math.floor(random() * (most - fewest + 1)) - 1;
  for (let spread = uneven; ; spread *= 0.95) {
    const parts = Array.from({ length: between }, () => 1 + spread * (2 * random() - 1));
    const second = (seconds - 2 * EDGE) / parts.reduce((all, part) => all + part, 0);
    if (Math.min(...parts) * second < SHORTEST) continue;
    const tops = [EDGE];
    for (const part of parts) tops.push((tops.at(-1) as number) + part * second);
    return tops;
  }
}
