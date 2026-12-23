import { describe, expect, it } from 'vitest';
import { breathTops, cameraCount, SignalLog } from '../src/index.ts';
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

  it('works on any scale, because the wave has no unit', () => {
    const tops = every(4);
    expect(breathTops(wave(tops, { size: 0.002 }))).toHaveLength(breathTops(wave(tops)).length);
  });

  it('finds nothing in a few seconds of signal', () => {
    expect(breathTops(wave(every(4), { to: 4 }))).toEqual([]);
    expect(breathTops([])).toEqual([]);
  });
});

describe('the count for one minute', () => {
  it('counts the breaths whose top falls inside the minute, measured from the chime', () => {
    const seen = cameraCount(steady(4), 30);
    expect(seen.breaths).toHaveLength(15);
    expect(seen.breaths[0]).toBeCloseTo(3, 0);
    expect(seen.breaths.every((at) => at >= 0 && at < 60)).toBe(true);
    expect(seen.rate).toBeCloseTo(15);
    expect(seen.unclear).toBeNull();
  });

  it('works for a 20 second clip too', () => {
    const seen = cameraCount(steady(4), 40, 20);
    expect(seen.breaths).toHaveLength(5);
    expect(seen.unclear).toBeNull();
  });

  it("isn't trusted when Presage isn't confident", () => {
    expect(cameraCount(steady(4, 74), 30).unclear).toBe('unsure');
    expect(cameraCount({ ...steady(4), rates: [] }, 30)).toMatchObject({ rate: null, unclear: 'unsure' });
  });

  it("isn't trusted when Presage was only confident some of the time", () => {
    const patchy = rates(15).map(([at, r], i): [number, number, number] => [at, r, i % 2 ? 90 : 20]);
    expect(cameraCount({ ...steady(4), rates: patchy }, 30).unclear).toBe('unsure');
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

  it('ignores empty messages, and reads a missing value as zero', () => {
    const log = new SignalLog();
    log.add(null, wall);
    log.add({}, wall);
    log.add({ upperTrace: [{ timestamp: stamp(wall) }], rate: null }, wall);
    expect(log.trace).toEqual([[wall, 0]]);
  });
});
