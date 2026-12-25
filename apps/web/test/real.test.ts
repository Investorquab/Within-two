import { cameraCount } from '@within-two/core';
import { recordings } from '@within-two/core/recording';
import { describe, expect, it } from 'vitest';
import { BY_EYE } from '../../../packages/core/test/byEye.ts';
import { BEGINNINGS, realRound, WHOSE } from '../src/real.ts';

const sessions = recordings();
const signal = sessions.find(({ name }) => name === WHOSE)?.signal;

describe.each(BEGINNINGS)('the real minute from second %i', (from) => {
  const pick = () => BEGINNINGS.indexOf(from) / BEGINNINGS.length;
  const { marks, chest, real } = realRound(sessions, undefined, pick);

  it('would get an answer in the app, and the same one as by eye', () => {
    expect(real?.from).toBe(from);
    const { unclear, rate } = cameraCount(
      signal as NonNullable<typeof signal>,
      (signal?.trace[0]?.[0] ?? 0) + from,
    );
    expect(unclear).toBeNull();
    expect(real?.rate).toBe(rate);
    expect(marks).toHaveLength(BY_EYE[WHOSE]?.filter((at) => at >= from && at < from + 60).length as number);
  });

  it('can be counted: every breath can be seen, and none is cut in half', () => {
    const moves = Array.from({ length: 60 * 30 + 1 }, (_, i) => chest(i / 30));
    const lowest = (from: number, to: number) =>
      Math.min(...moves.slice(Math.floor(from * 30), Math.ceil(to * 30) + 1));
    marks.forEach((mark, i) => {
      const [before, after] = [marks[i - 1] ?? 0, marks[i + 1] ?? 60];
      // Not much less than in the round before, where all of them are shallow.
      expect(chest(mark) - lowest(before, mark)).toBeGreaterThan(0.36);
      expect(chest(mark) - lowest(mark, after)).toBeGreaterThan(0.36);
    });
    expect(marks[0]).toBeGreaterThan(0.6);
    expect(marks.at(-1)).toBeLessThan(59.1);
    expect(moves[0]).toBeLessThan(0.45);
    expect(moves.at(-1)).toBeLessThan(0.45);
  });
});

it('plays another minute the next time', () => {
  for (const random of [0, 0.3, 0.6, 0.999]) {
    let last = realRound(sessions, undefined, () => random);
    for (let i = 0; i < 5; i++) {
      const next = realRound(sessions, last, () => random);
      expect(next.real?.from).not.toBe(last.real?.from);
      last = next;
    }
  }
});
