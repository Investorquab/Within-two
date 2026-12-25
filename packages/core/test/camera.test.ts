import { describe, expect, it } from 'vitest';
import { breathTops, cameraCount, chestLine, heightAt, SignalLog } from '../src/index.ts';
import { every, rates, steady, wave } from './wave.ts';

describe('finding breaths in the chest wave', () => {
  it.each([2.5, 3, 4, 5, 6.5])('finds every breath, one every %s seconds, at the right moment', (gap) => {
    const tops = every(gap);
    const real = tops.slice(2, -2);
    const near = (at: number) => at > (real[0] as number) - 1 && at < (real.at(-1) as number) + 1;
    const found = breathTops(wave(tops, { noise: 0.2 })).filter(near);
    expect(found).toHaveLength(real.length);
    for (const [i, at] of found.entries()) expect(Math.abs(at - (real[i] as number))).toBeLessThan(0.4);
  });

  it('copes with uneven breathing and a person slowly sinking into the chair', () => {
    const tops = [2, 5.1, 9, 12.2, 17.5, 20.3, 24, 28.4, 31, 36.2, 40, 43.1, 47.7, 51];
    const found = breathTops(wave(tops, { to: 55, drift: -0.05, noise: 0.2 }));
    expect(found.filter((at) => at > 4 && at < 50)).toHaveLength(12);
  });

  /** Breaths with a pause after each, so that a chest can also lie still. The top and the depth of each. */
  const humps = (breaths: [top: number, deep: number][], drift = 0): [number, number][] =>
    Array.from({ length: 60 * 30 }, (_, i) => {
      const at = i / 30;
      const heights = breaths.map(([top, deep]) => {
        const away = Math.min(1, Math.abs(at - top) / 1.7);
        return (deep * (1 + Math.cos(Math.PI * away))) / 2;
      });
      return [at, Math.max(...heights) + drift * at + 0.01 * Math.sin(7 * at)];
    });

  it('finds the shallow breaths between deep ones', () => {
    const depths = [1, 0.9, 1.1, 1, 0.22, 1, 1.2, 1, 0.9, 0.25, 0.2, 1.1, 1, 1];
    const breaths = depths.map((deep, i): [number, number] => [3 + 4 * i, deep]);
    const found = breathTops(humps(breaths));
    expect(found.map(Math.round)).toEqual(breaths.map(([top]) => top));
  });

  it.each([0, -0.03])(
    "gives nobody a breath they didn't take while they hold it, with a drift of %s",
    (drift) => {
      const tops = [3, 8, 13, 18, 30, 35, 40, 45, 57];
      const found = breathTops(
        humps(
          tops.map((top) => [top, 1]),
          drift,
        ),
      );
      expect(found.map(Math.round)).toEqual(tops);
    },
  );

  it('works on any scale, because the wave has no unit', () => {
    const tops = every(4);
    expect(breathTops(wave(tops, { size: 0.002 }))).toHaveLength(breathTops(wave(tops)).length);
  });

  it('finds nothing in a few seconds of signal', () => {
    expect(breathTops(wave(every(4), { to: 4 }))).toEqual([]);
    expect(breathTops([])).toEqual([]);
  });
});

describe('the line to look at', () => {
  const minute = (tops: number[], more = {}) => chestLine(wave(tops, more), 30, 90);
  const highest = (line: [number, number][], near: number) =>
    line.filter(([at]) => Math.abs(at - near) < 1.5).reduce((a, b) => (b[1] > a[1] ? b : a));

  it('covers the minute and nothing else, from 0 at the lowest to 1 at the highest', () => {
    const line = minute(every(4));
    // Ten a second, with both ends.
    expect(line).toHaveLength(601);
    expect(line[0]?.[0]).toBeCloseTo(0, 1);
    expect(line.at(-1)?.[0]).toBeCloseTo(60, 0);
    const heights = line.map(([, height]) => height);
    expect(Math.min(...heights)).toBeCloseTo(0, 1);
    expect(Math.max(...heights)).toBeCloseTo(1, 1);
  });

  it('is highest where the marks are', () => {
    const signal = { trace: wave(every(4), { noise: 0.2, drift: 0.05 }), rates: rates(15) };
    const line = chestLine(signal.trace, 30, 90);
    const { breaths } = cameraCount(signal, 30);
    expect(breaths).toHaveLength(15);
    for (const at of breaths) expect(Math.abs(highest(line, at)[0] - at)).toBeLessThan(0.11);
  });

  it('is not flattened by one big sigh, which stays inside the watch', () => {
    const trace = wave(every(4)).map(([at, height]): [number, number] => [
      at,
      at > 59 && at < 63 ? 6 * height : height,
    ]);
    const line = chestLine(trace, 30, 90);
    expect(highest(line, 15)[1] - Math.min(...line.map(([, height]) => height))).toBeGreaterThan(0.6);
    expect(line.every(([, height]) => height >= -0.2 && height <= 1.2)).toBe(true);
  });

  it('is as tall at its newest end as anywhere else while it is live', () => {
    const trace = wave(every(4), { to: 61 });
    const newest = chestLine(trace, 20, 61, true).at(-1);
    // The chest is at its highest at second 61.
    expect(newest?.[0]).toBeCloseTo(41, 0);
    expect(newest?.[1]).toBeGreaterThan(0.9);
  });

  it('can be read at any second, also past its ends', () => {
    const line: [number, number][] = [
      [1, 0],
      [2, 1],
      [4, 0.5],
    ];
    const heights = [0, 1, 1.5, 2, 3, 4, 9].map((at) => heightAt(line, at));
    expect(heights).toEqual([0, 0, 0.5, 1, 0.75, 0.5, 0.5]);
    expect(heightAt([], 3)).toBe(0);
  });

  it('is empty without a signal', () => {
    expect(chestLine([], 30, 90)).toEqual([]);
    expect(chestLine(wave(every(4), { to: 20 }), 30, 90)).toEqual([]);
    expect(chestLine([[31, 5]], 30, 90)).toEqual([]);
    // A chest that doesn't move is a flat line, not a division by zero.
    const still = chestLine(
      wave(every(4)).map(([at]) => [at, 3]),
      30,
      90,
    );
    expect(still.every(([, height]) => height === 0)).toBe(true);
  });
});

describe('the count for one minute', () => {
  it('counts the breaths whose top falls inside the minute, measured from its start', () => {
    const seen = cameraCount(steady(4), 30);
    expect(seen.breaths).toHaveLength(15);
    expect(seen.breaths[0]).toBeCloseTo(3, 0);
    expect(seen.breaths.every((at) => at >= 0 && at < 60)).toBe(true);
    expect(seen.rate).toBeCloseTo(15);
    expect(seen.unclear).toBeNull();
  });

  it("isn't trusted when Presage isn't confident", () => {
    expect(cameraCount(steady(4, 59), 30).unclear).toBe('unsure');
    expect(cameraCount({ ...steady(4), rates: [] }, 30)).toMatchObject({ rate: null, unclear: 'unsure' });
  });

  it("isn't trusted when Presage was only confident some of the time", () => {
    const patchy = rates(15).map(([at, r], i): [number, number, number] => [at, r, i % 2 ? 90 : 20]);
    expect(cameraCount({ ...steady(4), rates: patchy }, 30).unclear).toBe('unsure');
  });

  it("isn't trusted when Presage was sure, but hardly said anything", () => {
    const now = (seconds: number) => ({
      ...steady(4),
      rates: rates(15).filter(([at]) => at % seconds === 0),
    });
    // A real recording has a rate every two seconds or so.
    expect(cameraCount(now(2), 30).unclear).toBeNull();
    expect(cameraCount(now(6), 30).unclear).toBe('unsure');
    expect(cameraCount(now(45), 30).unclear).toBe('unsure');
  });

  it("isn't trusted when the marks and Presage's own rate disagree", () => {
    expect(cameraCount({ ...steady(4), rates: rates(16) }, 30).unclear).toBeNull();
    expect(cameraCount({ ...steady(4), rates: rates(17) }, 30).unclear).toBe('disagree');
  });

  it.each([
    ['last', 78, 90],
    ['first', 30, 41],
  ])("isn't trusted when the %s breaths of the minute left no mark", (_, from, to) => {
    // They shift in the chair and the chest hardly shows for a while. Presage's own rate carries on.
    const tops = every(3.5);
    const shown = tops.filter((at) => at < from || at > to);
    const signal = { trace: wave(shown), rates: rates(60 / 3.5) };
    expect(cameraCount(signal, 30)).toMatchObject({ unclear: 'disagree' });
    expect(cameraCount({ ...signal, trace: wave(tops) }, 30).unclear).toBeNull();
  });

  it('is trusted when breathing speeds up during the minute, because both look at the same 30 seconds', () => {
    // Every 5 seconds until second 60, then every 3. Presage's rate lags by its 30 second window.
    const tops = [...every(5, { to: 60 }), ...every(3, { from: 62, to: 99 })];
    const lagging = rates(0).map(([at]): [number, number, number] => {
      const share = Math.min(1, Math.max(0, (at - 60) / 30));
      return [at, 12 + share * 8, 90];
    });
    const seen = cameraCount({ trace: wave(tops), rates: lagging }, 30);
    expect(seen.unclear).toBeNull();
    expect(seen.breaths).toHaveLength(tops.filter((at) => at >= 30 && at < 90).length);
  });

  it('is trusted when the two agree exactly', () => {
    const signal = steady(4);
    expect(cameraCount({ ...signal, rates: rates(15) }, 30).unclear).toBeNull();
  });

  it("isn't trusted when part of the minute is missing", () => {
    const signal = steady(4);
    const hole = signal.trace.filter(([at]) => at < 50 || at > 53);
    expect(cameraCount({ ...signal, trace: hole }, 30).unclear).toBe('dropped');
    const early = signal.trace.filter(([at]) => at < 80);
    expect(cameraCount({ ...signal, trace: early }, 30).unclear).toBe('dropped');
    expect(cameraCount({ trace: [], rates: [] }, 30)).toEqual({
      breaths: [],
      rate: null,
      unclear: 'dropped',
    });
  });
});

describe('collecting what the SDK sends', () => {
  const wall = 1_766_460_000;
  const stamp = (seconds: number) => Math.round(seconds * 1e6);

  it('uses wall clock stamps as they are, keeps order and drops repeats', () => {
    const log = new SignalLog();
    log.add({ upperTrace: [{ timestamp: stamp(wall - 1), value: 1 }] }, wall);
    log.add(
      {
        upperTrace: [
          { timestamp: stamp(wall - 1), value: 9 },
          { timestamp: { toString: () => String(stamp(wall - 0.5)) }, value: 2 },
        ],
        rate: [{ timestamp: stamp(wall - 0.5), value: 14, confidence: 81 }],
      },
      wall,
    );
    expect(log.trace).toEqual([
      [wall - 1, 1],
      [wall - 0.5, 2],
    ]);
    expect(log.rates).toEqual([[wall - 0.5, 14, 81]]);
  });

  it('lines up stamps from another clock with the quickest arrival', () => {
    const log = new SignalLog();
    log.add({ upperTrace: [{ timestamp: stamp(10), value: 0 }] }, wall + 0.4);
    log.add({ upperTrace: [{ timestamp: stamp(11), value: 0 }] }, wall + 1.1);
    expect(log.trace.at(-1)?.[0]).toBeCloseTo(wall + 1.1, 3);
  });

  it('lines up stamps from the future, after Windows has put its clock forward', () => {
    const log = new SignalLog();
    for (const at of [0, 1, 2]) {
      log.add({ upperTrace: [{ timestamp: stamp(wall + 20 + at), value: 0 }] }, wall + at + 0.1);
    }
    expect(log.trace.map(([at]) => Math.round(at - wall))).toEqual([0, 1, 2]);
  });

  it('ignores empty messages, and reads a missing value as zero', () => {
    const log = new SignalLog();
    log.add(null, wall);
    log.add({}, wall);
    log.add({ upperTrace: [{ timestamp: stamp(wall) }], rate: null }, wall);
    expect(log.trace).toEqual([[wall, 0]]);
  });
});
