import { expect, it } from 'vitest';
import { CLIPS } from '../src/clips.ts';
import { verdict } from '../src/verdict.ts';

it('needs the exact number in a short clip, and says what a miss would mean over a minute', () => {
  expect(verdict(5, 5, 20).title).toBe('Exactly right');
  expect(verdict(4, 5, 20)).toEqual({
    good: false,
    title: 'You missed one',
    text: 'You counted 4 and there were 5. One out every 20 seconds is three out after a minute, and the exam allows two.',
  });
  expect(verdict(7, 5, 20)).toEqual({
    good: false,
    title: 'Two too many',
    text: 'You counted 7 and there were 5. Two out every 20 seconds is six out after a minute, and the exam allows two.',
  });
});

it('gives the full minute the two breaths the exam gives', () => {
  expect(verdict(16, 16, 60).title).toBe('Exactly right');
  expect(verdict(14, 16, 60).title).toBe('Within two');
  expect(verdict(18, 16, 60).title).toBe('Within two');
  expect(verdict(13, 16, 60).title).toBe('Outside two');
  expect(verdict(19, 16, 60).title).toBe('Outside two');
  expect([13, 14, 16, 18, 19].map((yours) => verdict(yours, 16, 60).good)).toEqual([
    false,
    true,
    true,
    true,
    false,
  ]);
});

it.each(CLIPS.map((clip, i) => [i + 1, clip] as const))('clip %i can be counted', (_, { tops, seconds }) => {
  const gaps = tops.slice(1).map((top, i) => top - (tops[i] as number));
  expect(Math.min(...gaps)).toBeGreaterThan(2);
  expect(Math.max(...gaps)).toBeLessThan(7);
  // Nobody should have to guess whether a breath at the very edge counts.
  expect(tops[0]).toBeGreaterThan(1);
  expect(tops.at(-1)).toBeLessThan(seconds - 1);
});
