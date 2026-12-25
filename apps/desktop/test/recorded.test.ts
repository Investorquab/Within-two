import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { BY_EYE } from '../../../packages/core/test/byEye.ts';
import { RecordedSource, WHOSE } from '../src/screens/recorded.ts';
import { Sitting } from '../src/screens/sitting.ts';
import { makeClock } from '../src/screens/source.ts';

// The chest is drawn on a canvas, and there is none here.
const film = vi.hoisted(() => ({ stop: vi.fn(), chest: (): number => 0 }));
vi.mock('../src/screens/drawing.ts', () => ({
  filmDrawing: async (chest: () => number) => {
    film.chest = chest;
    return { stream: {}, stop: film.stop };
  },
}));

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

const nothing = () => {};
const pass = (seconds: number) => vi.advanceTimersByTimeAsync(seconds * 1000);

function sit(speed = 1) {
  const clock = makeClock(speed);
  const sitting = new Sitting('yourself', {
    clock,
    source: () => new RecordedSource(clock),
    recorder: { takes: [], start: nothing, stop: nothing, drop: nothing, dropAll: nothing },
    chimes: { wake: nothing, ring: nothing, close: nothing },
  });
  const timer = setInterval(() => sitting.tick(), 500);
  sitting.act({ do: 'agree' });
  return { sitting, close: () => clearInterval(timer) };
}

/** Which second of the recording is playing, after so many seconds of waiting. */
function playing(waited: number): number {
  let at = 124.5 + waited;
  while (at > 172.05) at -= 172.05 - 130.1;
  return at;
}

// It goes round after 47.55 seconds.
it.each([7, 11.3, 15, 21.7, 28, 33.6, 39, 44.2, 45.9, 47.4, 47.6, 47.8, 48.1, 52, 60.9, 71, 88.4, 100])(
  'gives an answer to a minute that begins after %d seconds of waiting, the same one as by eye',
  async (waited) => {
    const { sitting, close } = sit();
    await pass(waited);
    expect(sitting.view().ready).toBe('clear');
    sitting.start();
    const from = playing(waited);
    await pass(60.6);
    expect(sitting.view().session.step).toBe('count');
    sitting.act({ do: 'type', number: 18 });
    await pass(4);
    const [seen] = sitting.view().seen;
    expect(seen?.unclear).toBeNull();
    const marks = BY_EYE[WHOSE]?.map((at) => at - from) ?? [];
    // A breath right at either end can go to either side of it.
    const inside = marks.filter((at) => at > 0.3 && at < 59.7);
    const around = marks.filter((at) => at > -0.3 && at < 60.3);
    expect(seen?.breaths.length).toBeGreaterThanOrEqual(inside.length);
    expect(seen?.breaths.length).toBeLessThanOrEqual(around.length);
    expect(film.stop).toHaveBeenCalled();
    close();
  },
);

it('is clear within seven seconds, and nothing jumps where it goes round', async () => {
  const { sitting, close } = sit();
  await pass(5);
  expect(sitting.view().ready).toBe('no');
  await pass(2);
  expect(sitting.view().ready).toBe('clear');
  let last = film.chest();
  let furthest = 0;
  for (let i = 0; i < 60 * 30; i++) {
    await vi.advanceTimersByTimeAsync(1000 / 30);
    furthest = Math.max(furthest, Math.abs(film.chest() - last));
    last = film.chest();
  }
  // From all the way out to all the way in is 1.2.
  expect(furthest).toBeGreaterThan(0.02);
  expect(furthest).toBeLessThan(0.08);
  close();
});

it('still gets its answer when the end of the minute is skipped', async () => {
  const { sitting, close } = sit();
  await pass(8);
  sitting.start();
  await pass(5);
  sitting.skip();
  await pass(2.5);
  expect(sitting.view().session.step).toBe('count');
  await pass(4);
  expect(sitting.view().seen[0]).toMatchObject({ unclear: null });
  expect(sitting.view().seen[0]?.breaths.length).toBeGreaterThan(15);
  close();
});
