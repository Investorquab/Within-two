import { cameraCount } from '@within-two/core';
import { type Recording, recordings } from '@within-two/core/recording';
import { describe, expect, it } from 'vitest';
import { BY_EYE } from '../../../packages/core/test/byEye.ts';
import type { Round } from '../src/clips.ts';
import { PEOPLE, realRound } from '../src/real.ts';

const sessions = recordings();
/** The round before, as far as the choice of the next one goes. */
const after = (whose: string) => ({ real: { whose } }) as Round;
const minutes = PEOPLE.flatMap(({ name, beginnings }) => beginnings.map((from) => [name, from] as const));

describe.each(minutes)('the real minute of %s from second %i', (name, from) => {
  const { beginnings } = PEOPLE.find((one) => one.name === name) as (typeof PEOPLE)[0];
  const other = PEOPLE.find((one) => one.name !== name) as (typeof PEOPLE)[0];
  const pick = () => beginnings.indexOf(from) / beginnings.length;
  const { marks, chest, real } = realRound(sessions, after(other.name), pick);

  it('would get an answer in the app, and the same one as by eye', () => {
    expect(real).toMatchObject({ whose: name, from });
    const { signal } = sessions.find((one) => one.name === name) as Recording;
    const { unclear, rate } = cameraCount(signal, (signal.trace[0]?.[0] ?? 0) + from);
    expect(unclear).toBeNull();
    expect(real?.rate).toBe(rate);
    expect(marks).toHaveLength(BY_EYE[name]?.filter((at) => at >= from && at < from + 60).length as number);
  });

  it('can be counted: the breaths can be seen, and none is cut in half', () => {
    const moves = Array.from({ length: 60 * 30 + 1 }, (_, i) => chest(i / 30));
    const lowest = (from: number, to: number) =>
      Math.min(...moves.slice(Math.floor(from * 30), Math.ceil(to * 30) + 1));
    const deep = marks.map((mark, i) => {
      const [before, after] = [marks[i - 1] ?? 0, marks[i + 1] ?? 60];
      return Math.min(chest(mark) - lowest(before, mark), chest(mark) - lowest(mark, after));
    });
    // In the round before, where all of them are shallow, it's 0.38. Two may be shallower than that, because
    // two may be missed here.
    expect(deep.filter((depth) => depth < 0.36).length).toBeLessThanOrEqual(2);
    expect(Math.min(...deep)).toBeGreaterThan(0.24);
    expect(marks[0]).toBeGreaterThan(0.6);
    expect(marks.at(-1)).toBeLessThan(59.1);
    expect(moves[0]).toBeLessThan(0.45);
    expect(moves.at(-1)).toBeLessThan(0.55);
  });
});

it('is somebody else the next time, who breathes another number of times', () => {
  for (const random of [0, 0.3, 0.6, 0.999]) {
    let last = realRound(sessions, undefined, () => random);
    expect(last.real?.whose).toBe('CrossRoads');
    for (let i = 0; i < 4; i++) {
      const next = realRound(sessions, last, () => random);
      expect(next.real?.whose).not.toBe(last.real?.whose);
      expect(next.marks.length).not.toBe(last.marks.length);
      last = next;
    }
  }
});
