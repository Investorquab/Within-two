import { chestAt } from '@within-two/ui';
import { describe, expect, it } from 'vitest';
import { breathe, CLIPS } from '../src/clips.ts';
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

describe.each(CLIPS.map((clip, i) => [i + 1, clip] as const))('clip %i', (_, clip) => {
  const { seconds, breaths } = clip;
  const rounds = Array.from({ length: 400 }, () => breathe(clip));

  it('can be counted, every time', () => {
    for (const tops of rounds) {
      const gaps = tops.slice(1).map((top, i) => top - (tops[i] as number));
      expect(Math.min(...gaps)).toBeGreaterThan(2);
      expect(Math.max(...gaps)).toBeLessThan(7);
      // Nobody should have to guess whether a breath at the very edge counts.
      expect(chestAt(tops, 0)).toBeCloseTo(0);
      expect(chestAt(tops, seconds)).toBeCloseTo(0);
      // As many as the chest rises, seen thirty times a second.
      const chest = Array.from({ length: seconds * 30 }, (_, i) => chestAt(tops, i / 30));
      const seen = chest.filter((now, i) => now > 0.5 && (chest[i - 1] ?? 1) <= 0.5);
      expect(seen).toHaveLength(tops.length);
    }
  });

  it("doesn't tell from the last round what comes next", () => {
    const [fewest, most] = breaths;
    const counts = new Set(rounds.map((tops) => tops.length));
    expect([...counts].sort((a, b) => a - b)).toEqual(
      Array.from({ length: most - fewest + 1 }, (_, i) => fewest + i),
    );
    expect(new Set(rounds.map(String)).size).toBe(rounds.length);
  });
});
