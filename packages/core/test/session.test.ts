import { describe, expect, it } from 'vitest';
import {
  type Action,
  begin,
  elapsed,
  isOpen,
  type Kind,
  next,
  readKept,
  type Session,
  toKeep,
} from '../src/index.ts';

const play = (kind: Kind, ...actions: Action[]): Session => actions.reduce(next, begin(kind));

const whole: Action[] = [
  { do: 'agree' },
  { do: 'start', at: 100 },
  { do: 'time up' },
  { do: 'type', number: 16 },
  { do: 'start', at: 200 },
  { do: 'time up' },
  { do: 'type', number: 18 },
];

describe('a session', () => {
  it('goes through two minutes on someone else', () => {
    const steps = whole.map((_, i) => play('someone', ...whole.slice(0, i + 1)).step);
    expect(steps).toEqual(['check', 'minute', 'count', 'tell', 'minute', 'count', 'result']);
    expect(play('someone', ...whole).minutes).toEqual([
      { start: 100, yours: 16 },
      { start: 200, yours: 18 },
    ]);
  });

  it('is one minute long on your own', () => {
    expect(play('yourself', ...whole.slice(0, 4))).toMatchObject({
      step: 'result',
      minutes: [{ start: 100, yours: 16 }],
    });
  });

  it('never turns the camera on when they say no thanks', () => {
    const no = play('someone', { do: 'decline' });
    expect(no.step).toBe('declined');
    expect(next(no, { do: 'agree' })).toBe(no);
    expect(next(no, { do: 'start', at: 1 })).toBe(no);
  });

  it("can't start a minute, type a number or see a result before agreeing", () => {
    const fresh = begin('someone');
    for (const action of whole.slice(1)) expect(next(fresh, action)).toBe(fresh);
  });

  it('stops from every open step, and forgets the minutes', () => {
    for (let i = 0; i <= whole.length; i++) {
      const before = play('someone', ...whole.slice(0, i));
      expect(next(before, { do: 'stop', by: 'person' })).toMatchObject({
        step: 'stopped',
        minutes: [],
        stoppedBy: 'person',
      });
    }
    const replaying = play('someone', ...whole, { do: 'replay' });
    expect(next(replaying, { do: 'stop', by: 'waiting' }).stoppedBy).toBe('waiting');
  });

  it("can't be stopped once it is over, so a finished session stays finished", () => {
    const over = play('someone', ...whole, { do: 'finish' });
    expect(isOpen(over.step)).toBe(false);
    expect(next(over, { do: 'stop', by: 'waiting' })).toBe(over);
  });

  it('throws a minute away when they leave the picture, and offers it again', () => {
    const first = play('someone', ...whole.slice(0, 2), { do: 'left' });
    expect(first).toMatchObject({ step: 'check', minutes: [], left: true });
    const again = next(first, { do: 'start', at: 130 });
    // The screen has to look the same before and after it begins, so what it says about this stays too.
    expect(again).toMatchObject({ step: 'minute', minutes: [{ start: 130 }], left: true });
    expect(next(again, { do: 'time up' }).left).toBe(false);
    const second = play('someone', ...whole.slice(0, 5), { do: 'left' });
    expect(second).toMatchObject({ step: 'tell', minutes: [{ start: 100, yours: 16 }], left: true });
  });

  it('takes only whole numbers from 1 to 60, or a lost count', () => {
    const asking = play('someone', ...whole.slice(0, 3));
    for (const number of [0, -3, 61, 14.5, Number.NaN])
      expect(next(asking, { do: 'type', number })).toBe(asking);
    expect(next(asking, { do: 'lost count' }).minutes[0]?.yours).toBeNull();
  });

  it('can be watched back and returned to', () => {
    const back = play('someone', ...whole, { do: 'replay' }, { do: 'back' });
    expect(back.step).toBe('result');
    expect(back.minutes).toHaveLength(2);
  });

  it('keeps the clock between 0 and 60', () => {
    expect([99, 130, 161].map((now) => elapsed({ start: 100 }, now))).toEqual([0, 30, 60]);
  });
});

describe('what may be kept', () => {
  const camera = [
    { breaths: [1, 5, 9], rate: 3, unclear: null },
    { breaths: [1, 5], rate: null, unclear: 'unsure' as const },
  ];

  it('is the day and the numbers, and no count the camera was unsure of', () => {
    const kept = toKeep(play('someone', ...whole), camera, '2026-12-24');
    expect(kept).toEqual({
      day: '2026-12-24',
      kind: 'someone',
      minutes: [
        { yours: 16, camera: 3 },
        { yours: 18, camera: null },
      ],
    });
    expect(readKept(JSON.parse(JSON.stringify(kept)))).toEqual(kept);
  });

  it('says when the numbers were made up', () => {
    const kept = toKeep(play('someone', ...whole), camera, '2026-12-24', true);
    expect(kept.demo).toBe(true);
    expect(readKept(JSON.parse(JSON.stringify(kept)))).toEqual(kept);
    expect(readKept({ ...kept, demo: 'yes' })).not.toHaveProperty('demo');
  });

  it('drops anything extra and refuses anything odd', () => {
    const good = {
      day: '2026-12-24',
      kind: 'yourself',
      minutes: [{ yours: 14, camera: 15, name: 'Mum' }],
      note: 'x',
    };
    expect(readKept(good)).toEqual({
      day: '2026-12-24',
      kind: 'yourself',
      minutes: [{ yours: 14, camera: 15 }],
    });
    for (const bad of [
      null,
      'text',
      { ...good, day: 'yesterday' },
      { ...good, day: '2026-99-99' },
      { ...good, day: '2026-02-30' },
      { ...good, kind: 'patient' },
      { ...good, minutes: [] },
      { ...good, minutes: [{ yours: '14', camera: 15 }] },
      { ...good, minutes: [{ yours: 14, camera: 400 }] },
      { ...good, minutes: [null] },
    ]) {
      expect(readKept(bad)).toBeNull();
    }
  });
});
