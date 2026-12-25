import { describe, expect, it } from 'vitest';
import { recordings } from '../recording/index.ts';
import { cameraCount } from '../src/index.ts';
import { BY_EYE } from './byEye.ts';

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
