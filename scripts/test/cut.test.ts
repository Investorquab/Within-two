import { describe, expect, it } from 'vitest';
import { every, rates, steady, wave } from '../../packages/core/test/wave.ts';
import { belowChin, chooseCut, whereabouts } from '../cut.ts';

describe('where to cut', () => {
  it('begins and ends at the bottom, between two breaths', () => {
    const cut = chooseCut(steady(4), 20);
    expect(cut?.breaths).toHaveLength(5);
    // Tops come at 1, 5, 9 and so on, so the bottoms are at 3, 7, 11.
    expect(((cut?.start ?? 0) - 3) % 4).toBeCloseTo(0, 0);
    for (const at of cut?.breaths ?? []) {
      expect(at).toBeGreaterThan(1.4);
      expect(at).toBeLessThan(18.6);
    }
  });

  it('gives the times from the start of the clip', () => {
    const tops = [2, 6, 11, 14, 18, 23, 27, 31, 35, 40, 44, 48, 52, 57, 61];
    const cut = chooseCut({ trace: wave(tops, { to: 64 }), rates: rates(14.6, 90, { to: 64 }) }, 20);
    const inFilm = cut?.breaths.map((at) => at + (cut?.start ?? 0)) ?? [];
    expect(inFilm.length).toBeGreaterThan(3);
    for (const at of inFilm) expect(Math.min(...tops.map((top) => Math.abs(top - at)))).toBeLessThan(0.15);
  });

  it('never shows a stretch the camera was unsure of', () => {
    expect(chooseCut(steady(4, 60), 20)).toBeNull();
    const late = { ...steady(4), rates: [...rates(15, 20, { to: 50 }), ...rates(15, 90, { from: 50 })] };
    expect(chooseCut(late, 20)?.start).toBeGreaterThan(38);
  });

  it('can be told to look later in the film', () => {
    expect(chooseCut(steady(4), 20, 45)?.start).toBeGreaterThanOrEqual(45);
    expect(chooseCut(steady(4), 20, 90)).toBeNull();
  });

  it('finds a whole minute too', () => {
    const cut = chooseCut(steady(3.75), 60);
    expect(cut?.breaths).toHaveLength(16);
    expect(cut?.rate).toBeCloseTo(16);
  });

  it('says so when there is nothing to cut', () => {
    expect(chooseCut({ trace: [], rates: [] }, 20)).toBeNull();
    expect(chooseCut({ trace: wave(every(4, { to: 12 }), { to: 14 }), rates: rates(15) }, 20)).toBeNull();
  });
});

describe('what to show', () => {
  const face = (chin: number, middle = 0.5) => ({ at: 1, middle, chin });
  const wide = { width: 1920, height: 1080 };
  const tall = { width: 1080, height: 1920 };

  it('starts below the lowest the chin ever gets', () => {
    const { y, size } = belowChin([face(0.4), face(0.45), face(0.41)], wide);
    expect(y).toBeGreaterThan(0.45 * 1080);
    expect(y + size).toBeLessThanOrEqual(1080);
  });

  it('keeps the person in the middle, and stays inside the picture', () => {
    const { x, size } = belowChin([face(0.4, 0.6)], wide);
    expect(x + size / 2).toBeCloseTo(0.6 * 1920, -1);
    const edge = belowChin([face(0.4, 0.95)], wide);
    expect(edge.x + edge.size).toBeLessThanOrEqual(1920);
  });

  it('shows the chest, not the lap, in an upright film', () => {
    const { x, y, size } = belowChin([face(0.35)], tall);
    expect({ x, size }).toEqual({ x: 0, size: 1080 });
    expect(y).toBeLessThan(0.4 * 1920);
  });

  it('understands pixels as well as shares', () => {
    const shares = [face(0.4, 0.55)];
    const pixels = [face(0.4 * 1080, 0.55 * 1920)];
    expect(belowChin(pixels, wide)).toEqual(belowChin(shares, wide));
  });

  it('gives sizes a film can have', () => {
    const { x, y, size } = belowChin([face(0.4321, 0.4777)], wide);
    for (const n of [x, y, size]) expect(n % 2).toBe(0);
  });

  it('refuses rather than show a face or a smudge', () => {
    expect(() => belowChin([], wide)).toThrow('no face');
    expect(() => belowChin([face(0.9)], wide)).toThrow('further away');
  });

  it('keeps two numbers of a face, and nothing of what it looks like', () => {
    const outline = [
      { x: 0.4, y: 0.1 },
      { x: 0.6, y: 0.1 },
      { x: 0.5, y: 0.4 },
    ];
    expect(whereabouts(7, outline)).toEqual({ at: 7, middle: 0.5, chin: 0.4 });
    expect(whereabouts(7, [])).toBeNull();
  });
});
