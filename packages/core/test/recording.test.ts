import { describe, expect, it } from 'vitest';
import { recording, STARTS } from '../recording/index.ts';
import { cameraCount } from '../src/index.ts';

/** The middle of every wave, read off a drawing of the signal by eye. Seconds from its start. */
const BY_EYE = [
  2.3, 5.7, 9.4, 13.2, 17.1, 20, 23.5, 26.8, 30.9, 33.9, 37.2, 40.8, 43.9, 46.8, 49.8, 53.3, 57.8, 61.5, 64.7,
  68.2, 72.1, 74.4, 77.9, 80.9, 85,
];

describe('a real recording', () => {
  const signal = recording();
  const start = signal.trace[0]?.[0] as number;
  const minutes = Array.from({ length: STARTS }, (_, second) => ({
    second,
    ...cameraCount(signal, start + second),
  }));
  const graded = minutes.filter(({ unclear }) => !unclear);

  it('is graded where Presage was sure of its signal, and refused where it was not', () => {
    expect(graded).toHaveLength(18);
    expect(minutes.filter(({ unclear }) => unclear === 'unsure')).toHaveLength(5);
  });

  it('gets a count that is at most one away from counting the waves by eye', () => {
    for (const { second, breaths } of graded) {
      const seen = BY_EYE.filter((at) => at >= second && at < second + 60).length;
      expect(Math.abs(breaths.length - seen), `from second ${second}`).toBeLessThanOrEqual(1);
    }
  });
});
