import { describe, expect, it } from 'vitest';
import { type CameraCount, change, compare, headline, inWords, ownHeadline, shortcut } from '../src/index.ts';

const camera = (count: number, unclear: CameraCount['unclear'] = null): CameraCount => ({
  breaths: Array.from({ length: count }, (_, i) => (i * 60) / count),
  rate: count,
  unclear,
});

describe("your count next to the camera's", () => {
  it.each([
    [17, 0, 'within'],
    [16, -1, 'within'],
    [18, 1, 'within'],
    [15, -2, 'only just'],
    [19, 2, 'only just'],
    [14, -3, 'too close'],
    [20, 3, 'too close'],
    [13, -4, 'outside'],
    [21, 4, 'outside'],
    [60, 43, 'outside'],
  ])('%i against 17 is %i apart: %s', (yours, apart, verdict) => {
    expect(compare(yours, camera(17))).toEqual({ apart, verdict });
  });

  it('gives no answer for an unclear minute, and says so when it was you who lost count', () => {
    expect(compare(null, camera(17))).toEqual({ apart: null, verdict: 'lost count' });
    expect(compare(null, camera(17, 'unsure'))).toEqual({ apart: null, verdict: 'no answer' });
    for (const why of ['dropped', 'unsure', 'disagree'] as const) {
      expect(compare(17, camera(17, why))).toEqual({ apart: null, verdict: 'no answer' });
    }
  });
});

describe('whether being told changed anything', () => {
  it.each([
    [17, 14, 'Three fewer breaths once they were told'],
    [14, 16, 'Two more breaths once they were told'],
    [15, 14, 'No clear change once they were told'],
    [15, 16, 'No clear change once they were told'],
    [15, 15, 'No clear change once they were told'],
    [30, 15, '15 fewer breaths once they were told'],
  ])('%i then %i: %s', (first, second, words) => {
    expect(headline(change(camera(first), camera(second)))).toBe(words);
  });

  it("doesn't compare when either minute was unclear", () => {
    expect(change(camera(17, 'unsure'), camera(14))).toBeNull();
    expect(change(camera(17), camera(14, 'dropped'))).toBeNull();
    expect(headline(null)).toBe('No comparison this time');
  });
});

describe('a minute on your own', () => {
  it.each([
    [15, 'The same as the camera'],
    [14, 'One breath fewer than the camera'],
    [17, 'Two breaths more than the camera'],
  ])('%i against 15: %s', (yours, words) => expect(ownHeadline(compare(yours, camera(15)))).toBe(words));

  it('says who has no number', () => {
    expect(ownHeadline(compare(null, camera(15)))).toBe('You lost count');
    expect(ownHeadline(compare(15, camera(15, 'unsure')))).toBe('No answer this time');
  });
});

it('works out the 15 second shortcut for each quarter', () => {
  expect(shortcut([0, 4, 8, 14.9, 15, 20, 29, 31, 35, 40, 44, 46, 50])).toEqual([16, 12, 16, 8]);
});

it('spells small numbers and leaves big ones as digits', () => {
  expect([0, 1, 12, 13].map(inWords)).toEqual(['no', 'one', 'twelve', '13']);
});
