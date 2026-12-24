import { describe, expect, it } from 'vitest';
import { recordings } from '../recording/index.ts';
import { cameraCount } from '../src/index.ts';

/** The middle of every wave, read off a drawing of the signal by eye. Seconds from its start. */
const BY_EYE: Record<string, number[]> = {
  Glassbreath: [
    2.3, 5.7, 9.4, 13.2, 17.1, 20, 23.5, 26.8, 30.9, 33.9, 37.2, 40.8, 43.9, 46.8, 49.8, 53.3, 57.8, 61.5,
    64.7, 68.2, 72.1, 74.4, 77.9, 80.9, 85,
  ],
  CrossRoads: [
    4.2, 9.3, 12.8, 18.2, 21, 27, 30.9, 34.2, 39.4, 43.1, 45.8, 55.1, 58.1, 60.5, 63.7, 67.8, 71.7, 76, 79.8,
    83.7, 85.9, 87.4, 89.2, 93.1, 96.4, 101, 105.6, 112.2, 115.4, 119.5, 123.6, 126.5, 130.5, 132.9, 138.3,
    140.8, 143.6, 145.9, 149.7, 152.4, 155.3, 158.3, 161.2, 164.8, 167.7, 172.7, 174.8, 177.3, 180, 183,
    186.3, 188.8, 192, 195, 197.7, 201.4, 204.7, 207.9, 211.1, 213.9, 217.1, 221.3, 225, 229.2, 232.9,
  ],
};

describe('real recordings', () => {
  /** Every minute that can begin on a whole second. They overlap. */
  const minutes = recordings().flatMap(({ name, signal, starts }) =>
    Array.from({ length: starts }, (_, second) => {
      const { breaths, unclear } = cameraCount(signal, (signal.trace[0]?.[0] as number) + second);
      const seen = BY_EYE[name]?.filter((at) => at >= second && at < second + 60).length as number;
      return { name, second, unclear, apart: Math.abs(breaths.length - seen) };
    }),
  );
  const count = (of: string, what: (minute: (typeof minutes)[number]) => boolean) =>
    minutes.filter((minute) => minute.name === of && what(minute)).length;

  it('gets the same count as the waves seen by eye, or is one breath out', () => {
    const answered = minutes.filter(({ unclear }) => !unclear);
    expect(answered.filter(({ apart }) => apart > 1)).toEqual([]);
    expect(count('Glassbreath', ({ unclear, apart }) => !unclear && !apart)).toBe(23);
    expect(count('CrossRoads', ({ unclear, apart }) => !unclear && !apart)).toBe(42);
    expect(count('CrossRoads', ({ unclear, apart }) => !unclear && !!apart)).toBe(7);
  });

  it('gives no answer where Presage was unsure, or its rate and the marks disagree', () => {
    expect(count('Glassbreath', ({ unclear }) => !!unclear)).toBe(0);
    expect(count('CrossRoads', ({ unclear }) => unclear === 'unsure')).toBe(67);
    expect(count('CrossRoads', ({ unclear }) => unclear === 'disagree')).toBe(57);
  });
});
