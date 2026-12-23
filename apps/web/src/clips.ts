import { type Jumper, MOSS } from '@within-two/ui';

/** Something to count: a filmed clip, or a drawing standing in for one. */
export interface Clip {
  seconds: number;
  /** The second at the top of each breath. */
  tops: number[];
  /** What the visitor is told before it starts. */
  intro: string;
  /** What the button to the next one says. */
  next?: string;
  /** Files in /clips. Without them the page draws a person instead, and says so. */
  film?: { video: string; still: string };
  drawn?: { jumper?: Jumper /** How far the chest moves, from 0 to 1. */; depth: number };
}

export const CLIPS: [Clip, ...Clip[]] = [
  {
    seconds: 20,
    tops: [2, 6.1, 10, 14.2, 18.05],
    intro: 'Watch my chest for 20 seconds. One rise and one fall is one breath.',
    next: 'Try a harder one',
    drawn: { depth: 1 },
  },
  {
    seconds: 20,
    tops: [1.8, 4.2, 9, 11.3, 15.4, 18.2],
    intro: 'Same again, but breathing less deeply and much less evenly.',
    next: 'Try the full minute',
    drawn: { jumper: MOSS, depth: 0.38 },
  },
  {
    seconds: 60,
    tops: [2, 5.1, 8.4, 11.3, 14.4, 18.3, 22.6, 26.4, 29.7, 33.9, 38.2, 42.6, 46.4, 50.1, 53.6, 57.6],
    intro: 'The real thing: a full minute, like the exam. This time you may be up to two out.',
    drawn: { depth: 0.7 },
  },
];
