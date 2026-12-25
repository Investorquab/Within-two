import type { Kind } from '@within-two/core';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { IDLE, PATIENCE, Sitting } from '../src/screens/sitting.ts';
import { type Clock, type Framing, type Listener, makeClock, type Trouble } from '../src/screens/source.ts';

const START = 1_800_000_000;
let now: number;
let person: { framing: Framing; confidence: number; gap: number };
let sources: { listener: Listener | null; stopped: boolean; clear: () => void }[];
let recorder: ReturnType<typeof makeRecorder>;
let rings: number[];
let sitting: Sitting;

function makeRecorder() {
  const takes: ({ url: string; lead: number } | null)[] = [];
  let running: number | null = null;
  return {
    takes,
    running: () => running,
    start: vi.fn((_: MediaStream, index: number) => {
      running = index;
    }),
    stop: vi.fn(() => {
      if (running !== null) takes[running] = { url: `blob:${running}`, lead: 0 };
      running = null;
    }),
    drop: vi.fn((index: number) => {
      if (running === index) running = null;
      takes[index] = null;
    }),
    dropAll: vi.fn(() => {
      running = null;
      takes.length = 0;
    }),
  };
}

/** The app's clock. In here time only passes when a test says so, however much somebody hurries it. */
const clock = { now: () => now, hurry: vi.fn() };

function sit(kind: Kind, own: Clock = clock) {
  sitting = new Sitting(kind, {
    clock: own,
    recorder,
    chimes: { wake: () => {}, ring: (times) => rings.push(times), close: () => {} },
    source: () => {
      const source = { listener: null as Listener | null, stopped: false, clear: vi.fn() };
      sources.push(source);
      return {
        clear: source.clear,
        start: async (listener) => {
          source.listener = listener;
          listener.picture({} as MediaStream);
        },
        stop: async () => {
          source.stopped = true;
        },
      };
    },
  });
}

/** Hands over what the camera saw at one moment. */
function see(at: number) {
  const live = sources.at(-1);
  if (!live?.listener || live.stopped) return;
  live.listener.framing(person.framing);
  if (person.framing === 'no face') return;
  live.listener.breathing({
    upperTrace: [1, 2, 3].map((i) => ({
      timestamp: (at + i / 30) * 1e6,
      value: Math.cos((2 * Math.PI * (at + i / 30 - START)) / person.gap),
    })),
    rate: [{ timestamp: at * 1e6, value: 60 / person.gap, confidence: person.confidence }],
  });
}

/** Lets time pass, with the person in front of the camera breathing all the while. */
function pass(seconds: number) {
  const until = now + seconds;
  while (now < until) {
    now += 0.1;
    see(now);
    sitting.tick();
  }
}

const step = () => sitting.view().session.step;
const camera = () => sources.some(({ stopped }) => !stopped);
const agree = () => sitting.act({ do: 'agree' });
const type = (number: number) => sitting.act({ do: 'type', number });

beforeEach(() => {
  clock.hurry.mockClear();
  now = START;
  person = { framing: 'ok', confidence: 88, gap: 4 };
  sources = [];
  rings = [];
  recorder = makeRecorder();
});

it.each([-3600, -45, -20, -5, 5, 20, 3600])(
  'puts the marks where they belong when Windows set its clock %i seconds on before the camera started',
  (jump) => {
    const counted = (ahead: number) => {
      now = START;
      sources = [];
      sit('yourself');
      agree();
      const minute = () => {
        const until = now + 100;
        while (now < until) {
          now += 0.1;
          // Stamped with the computer's clock, which isn't the app's any more.
          sources[0]?.listener?.framing('ok');
          sources[0]?.listener?.breathing(
            {
              upperTrace: [
                { timestamp: (now + ahead) * 1e6, value: Math.cos((2 * Math.PI * (now - START)) / 3.7) },
              ],
              rate: [{ timestamp: (now + ahead) * 1e6, value: 60 / 3.7, confidence: 88 }],
            },
            -ahead,
          );
          if (step() === 'check' && now > START + 30) sitting.start();
          sitting.tick();
        }
      };
      minute();
      return sitting.view().seen[0]?.breaths.map((at) => at.toFixed(1));
    };
    expect(counted(jump)).toEqual(counted(0));
    expect(counted(jump)).toHaveLength(16);
  },
);

it('hears what is still waiting after a pause, before it gives up on a minute', () => {
  sit('yourself');
  agree();
  pass(35);
  sitting.start();
  pass(58);
  // The computer is busy for a while, and only then hands over what the camera saw.
  const from = now;
  now += 20;
  sitting.tick();
  expect(step()).toBe('count');
  for (let at = from + 0.1; at < now; at += 0.1) see(at);
  sitting.tick();
  expect(sitting.view().seen).toMatchObject([{ unclear: null }]);
  expect(sitting.view().seen[0]?.breaths).toHaveLength(15);
});

describe.each([
  // What the SDK does: it looks at the computer's clock once, when the camera starts.
  ['counts on from when the camera started', false],
  // What it might do one day.
  ['follows the computer', true],
])('when Windows sets its clock during a minute, and the SDK %s', (_, follows) => {
  it.each([
    ['back', -20],
    ['back by an hour', -3600],
    ['forward', 20],
  ])('%s, it is never sure of a wrong count', (_, jump) => {
    vi.useFakeTimers({ now: START * 1000 });
    sit('yourself', makeClock());
    agree();
    // The chest keeps its own time.
    const began = performance.now();
    const breathe = (seconds: number) => {
      for (let i = 0; i < seconds * 10; i++) {
        vi.advanceTimersByTime(100);
        const chest = (performance.now() - began) / 1000;
        const timestamp = (follows ? Date.now() / 1000 : START + chest) * 1e6;
        sources[0]?.listener?.framing('ok');
        sources[0]?.listener?.breathing({
          upperTrace: [{ timestamp, value: Math.cos((2 * Math.PI * chest) / 4) }],
          rate: [{ timestamp, value: 15, confidence: 88 }],
        });
        sitting.tick();
      }
    };
    breathe(35);
    sitting.start();
    breathe(40);
    vi.setSystemTime(Date.now() + jump * 1000);
    let more = 0;
    while (step() === 'minute' && more++ < 60) breathe(1);
    const counted = (40 + more) / 4;
    breathe(10);
    vi.useRealTimers();
    // Whoever counts gets a minute, and either the right answer or none.
    expect(more).toBe(20);
    const [seen] = sitting.view().seen;
    if (!follows) expect(seen?.unclear).toBeNull();
    if (!seen?.unclear) expect(Math.abs((seen?.breaths.length ?? 0) - counted)).toBeLessThanOrEqual(1);
  });
});

it('runs two minutes from start to finish', () => {
  sit('someone');
  pass(5);
  expect(camera()).toBe(false);
  agree();
  expect(camera()).toBe(true);
  pass(2);
  expect(sitting.view().ready).toBe('clear');

  sitting.start();
  // A chime here would tell the person on camera when it begins.
  expect(rings).toEqual([]);
  pass(59);
  expect(step()).toBe('minute');
  pass(1.2);
  expect(step()).toBe('count');
  expect(rings).toEqual([2]);
  type(15);
  expect(step()).toBe('tell');

  person.gap = 5;
  pass(4);
  sitting.start();
  pass(60.2);
  type(12);
  expect(step()).toBe('result');
  expect(sitting.view().seen).toHaveLength(1);
  pass(4);

  const { seen, takes, waves } = sitting.view();
  expect(seen.map(({ breaths, unclear }) => [breaths.length, unclear])).toEqual([
    [15, null],
    [12, null],
  ]);
  expect(takes).toHaveLength(2);
  expect(rings).toEqual([2, 2]);

  // Ten points a second.
  expect(waves).toHaveLength(2);
  for (const wave of waves) expect(Math.abs(wave.length - 600)).toBeLessThanOrEqual(1);

  sitting.act({ do: 'finish' });
  expect(sitting.view().takes).toEqual([]);
  expect(sitting.view().waves).toEqual([]);
});

describe('the live line', () => {
  const live = () => sitting.view().live;

  it('is there before a minute on your own, and gone while you count', () => {
    sit('yourself');
    expect(live()).toEqual([]);
    agree();
    pass(12);
    // One point every tenth of a second, up to now. Highest and lowest once in every 4 second breath.
    expect(live().length).toBeGreaterThan(110);
    expect(live().at(-1)?.[0]).toBeGreaterThan(11.7);
    expect(Math.max(...live().map(([, height]) => height))).toBeCloseTo(1, 1);
    pass(60);
    // Not so long that its end is drawn over by its beginning.
    const [first, last] = [live()[0]?.[0] ?? 0, live().at(-1)?.[0] ?? 0];
    expect(last - first).toBeGreaterThan(48);
    expect(last - first).toBeLessThan(51);
    sitting.start();
    expect(step()).toBe('minute');
    pass(30);
    expect(live()).toEqual([]);
    pass(40);
    expect(step()).toBe('count');
    expect(live()).toEqual([]);
  });

  it('never shows a person on camera what is being measured', () => {
    sit('someone');
    agree();
    const during: string[] = [];
    const watch = (seconds: number) => {
      for (let i = 0; i < seconds; i++) {
        pass(1);
        during.push(step());
        expect(live()).toEqual([]);
      }
    };
    watch(20);
    sitting.start();
    watch(62);
    type(15);
    watch(20);
    sitting.start();
    watch(62);
    type(12);
    watch(5);
    expect([...new Set(during)]).toEqual(['check', 'minute', 'count', 'tell', 'result']);
  });

  it('goes away with the signal, and begins again instead of guessing what was in between', () => {
    sit('yourself');
    agree();
    pass(20);
    person.framing = 'no face';
    pass(3);
    expect(live()).toEqual([]);
    person.framing = 'ok';
    pass(5);
    expect(live()[0]?.[0]).toBeGreaterThan(22.9);
    expect(live().length).toBeGreaterThan(40);
  });
});

it('turns the camera off once the last minute is counted, before the result is read', () => {
  sit('yourself');
  agree();
  pass(2);
  sitting.start();
  pass(66);
  expect(step()).toBe('count');
  expect(camera()).toBe(false);
  expect(sitting.view().picture).toBeNull();
});

it('never turns the camera on when they say no', () => {
  sit('someone');
  sitting.act({ do: 'decline' });
  pass(1);
  expect(step()).toBe('declined');
  expect(sources).toHaveLength(0);
});

describe('stopping', () => {
  const reach: Record<string, () => void> = {
    check: () => {
      agree();
      pass(2);
    },
    'the first minute': () => {
      reach.check?.();
      sitting.start();
      pass(20);
    },
    'the first count': () => {
      reach['the first minute']?.();
      pass(41);
    },
    'the telling': () => {
      reach['the first count']?.();
      type(15);
      pass(1);
    },
    'the second minute': () => {
      reach['the telling']?.();
      sitting.start();
      pass(20);
    },
    'the second count': () => {
      reach['the second minute']?.();
      pass(41);
    },
  };
  it.each(Object.keys(reach))('during %s leaves the camera off and no video', (moment) => {
    sit('someone');
    reach[moment]?.();
    sitting.act({ do: 'stop', by: 'person' });
    expect(step()).toBe('stopped');
    expect(camera()).toBe(false);
    expect(recorder.takes).toEqual([]);
    expect(recorder.running()).toBeNull();
    expect(sitting.view().session.minutes).toEqual([]);
    pass(70);
    expect(step()).toBe('stopped');
    expect(rings.length).toBeLessThanOrEqual(2);
  });
});

it('throws a minute away, and its video, when they leave the picture', () => {
  sit('someone');
  agree();
  pass(2);
  sitting.start();
  pass(10);
  person.framing = 'no face';
  pass(2);
  expect(step()).toBe('minute');
  pass(1.5);
  expect(step()).toBe('check');
  expect(sitting.view().session.left).toBe(true);
  // Whoever is counting looks at the person, not at the screen, so they have to hear it.
  expect(rings).toEqual([1]);
  expect(recorder.running()).toBeNull();
  expect(sitting.view().ready).toBe('no');

  person.framing = 'ok';
  pass(2);
  sitting.start();
  expect(rings).toEqual([1]);
  expect(recorder.running()).toBe(0);
  expect(sitting.view().session.minutes).toHaveLength(1);
  pass(64);
  expect(rings).toEqual([1, 2]);
  expect(sitting.view().takes[0]).toBeTruthy();
  expect(sitting.view().seen).toHaveLength(1);
});

it('keeps the first minute when they leave during the second', () => {
  sit('someone');
  agree();
  pass(2);
  sitting.start();
  pass(60.5);
  type(15);
  pass(4);
  sitting.start();
  pass(5);
  person.framing = 'no face';
  pass(4);
  expect(step()).toBe('tell');
  expect(sitting.view().session.minutes).toHaveLength(1);
  expect(sitting.view().takes[0]).toBeTruthy();
});

it('forgives a face lost for a moment', () => {
  sit('someone');
  agree();
  pass(2);
  sitting.start();
  for (let i = 0; i < 5; i++) {
    person.framing = 'no face';
    pass(2);
    person.framing = 'ok';
    pass(2);
  }
  expect(step()).toBe('minute');
});

it('waits for a clear signal, then offers to carry on without one', () => {
  person.confidence = 40;
  sit('someone');
  agree();
  pass(PATIENCE - 1);
  expect(sitting.view().ready).toBe('no');
  pass(2);
  expect(sitting.view().ready).toBe('anyway');
  expect(sources[0]?.clear).not.toHaveBeenCalled();
  sitting.start();
  pass(65);
  type(15);
  expect(sitting.view().seen[0]?.unclear).toBe('unsure');
});

it('is ready on a slow computer once Presage is sure', () => {
  person = { ...person, framing: 'slow', confidence: 40 };
  sit('someone');
  agree();
  pass(40);
  expect(sitting.view().ready).toBe('no');
  person.confidence = 88;
  pass(4);
  expect(sitting.view().ready).toBe('clear');
});

it('is not ready while the picture is wrong, even with a clear signal before', () => {
  sit('someone');
  agree();
  pass(2);
  expect(sitting.view().ready).toBe('clear');
  person.framing = 'too dark';
  // A moment of it doesn't bring the picture back, because the screen would flicker.
  pass(1);
  expect(sitting.view().ready).toBe('clear');
  pass(1);
  expect(sitting.view().ready).toBe('no');
  // The source hears of it, and once is enough.
  expect(sources[0]?.clear).toHaveBeenCalledOnce();
});

it('stops by itself in an empty room, but not in the middle of a minute', () => {
  sit('someone');
  agree();
  pass(2);
  sitting.start();
  pass(59);
  expect(step()).toBe('minute');
  pass(2);
  pass(IDLE - 70);
  expect(step()).toBe('count');
  pass(80);
  expect(step()).toBe('stopped');
  expect(sitting.view().session.stoppedBy).toBe('waiting');
  expect(camera()).toBe(false);
});

it('stays open while somebody is still there', () => {
  sit('someone');
  agree();
  for (let i = 0; i < 4; i++) {
    pass(IDLE - 20);
    sitting.touch();
  }
  expect(step()).toBe('check');
});

it('shows what went wrong and starts a fresh camera on trying again', async () => {
  sit('someone');
  agree();
  const [first] = sources;
  first?.listener?.trouble('camera busy', 'in use');
  pass(0.1);
  expect(sitting.view().trouble).toEqual({ what: 'camera busy', detail: 'in use' });
  expect(sitting.view().ready).toBe('no');
  await sitting.retry();
  expect(first?.stopped).toBe(true);
  expect(sitting.view().trouble).toBeNull();
  // The old camera has nothing more to say.
  first?.listener?.trouble('stuck');
  pass(2);
  expect(sitting.view().trouble).toBeNull();
  expect(sitting.view().ready).toBe('clear');
});

it('turns the camera off when something goes wrong, because nothing is measured any more', () => {
  sit('someone');
  agree();
  pass(2);
  expect(sitting.view().picture).toBeTruthy();
  sources[0]?.listener?.trouble('key refused');
  pass(0.1);
  expect(camera()).toBe(false);
  expect(sitting.view().picture).toBeNull();
  expect(sitting.view().trouble?.what).toBe('key refused');
});

it('lets a minute run out when the connection drops in the middle, then turns the camera off', async () => {
  sit('someone');
  agree();
  pass(2);
  sitting.start();
  pass(30);
  const [first] = sources;
  first?.listener?.trouble('offline');
  if (first) first.listener = null;
  pass(29);
  expect(step()).toBe('minute');
  expect(camera()).toBe(true);
  pass(1.2);
  expect(step()).toBe('count');
  expect(camera()).toBe(false);
  type(15);

  // The video is still there to watch, the count isn't used, and trying again brings the camera back.
  expect(sitting.view().seen[0]?.unclear).toBe('dropped');
  expect(sitting.view().takes[0]).toBeTruthy();
  expect(sitting.view().trouble?.what).toBe('offline');
  await sitting.retry();
  pass(2);
  expect(step()).toBe('tell');
  expect(sitting.view().ready).toBe('clear');
});

it('turns the camera off when they leave a minute in which the connection has dropped', () => {
  sit('someone');
  agree();
  pass(2);
  sitting.start();
  pass(20);
  sources[0]?.listener?.trouble('offline');
  person.framing = 'no face';
  pass(4);
  // The screen says what went wrong, and that the camera is off.
  expect(step()).toBe('check');
  expect(sitting.view().trouble?.what).toBe('offline');
  expect(camera()).toBe(false);
  expect(sitting.view().picture).toBeNull();
});

it('waits for the new connection before it calls the signal clear again', async () => {
  sit('yourself');
  agree();
  pass(10);
  expect(sitting.view().ready).toBe('clear');
  sources[0]?.listener?.trouble('offline');
  pass(1);
  await sitting.retry();
  // The new camera sees them at once, and Presage hasn't said anything yet.
  sources[1]?.listener?.framing('ok');
  sitting.tick();
  expect(sitting.view().ready).toBe('no');
  pass(2);
  expect(sitting.view().ready).toBe('clear');
});

it('says so when a camera source fails in a way nobody expected', async () => {
  sitting = new Sitting('someone', {
    clock,
    recorder,
    chimes: { wake: () => {}, ring: () => {}, close: () => {} },
    source: () => ({ start: () => Promise.reject(new Error('no bridge')), stop: async () => {} }),
  });
  agree();
  await Promise.resolve();
  await Promise.resolve();
  sitting.tick();
  expect(sitting.view().trouble?.what satisfies Trouble | undefined).toBe('stuck');
});

it('skips the rest of a minute in the demo, and has no video of that one', () => {
  sit('someone');
  sitting.skip();
  agree();
  pass(2);
  sitting.skip();
  expect(clock.hurry).not.toHaveBeenCalled();
  sitting.start();
  const { start } = sitting.view().session.minutes[0] as { start: number };
  pass(10);
  expect(sitting.view().skipped).toBe(false);
  sitting.skip();
  expect(clock.hurry).toHaveBeenCalledExactlyOnceWith(start + 60);
  expect(sitting.view().skipped).toBe(true);
  pass(51);
  expect(step()).toBe('count');
  expect(rings).toEqual([2]);
  type(15);
  pass(4);
  // The signal is all there, so it can still be compared.
  expect(sitting.view().seen[0]).toMatchObject({ unclear: null });
  expect(sitting.view().takes[0]).toBeNull();
  // The next one is a minute like any other.
  sitting.start();
  expect(sitting.view().skipped).toBe(false);
  pass(61);
  expect(sitting.view().takes[1]).toBeTruthy();
});

it('closing the window in the middle leaves nothing running', () => {
  sit('someone');
  agree();
  pass(2);
  sitting.start();
  pass(5);
  sitting.close();
  expect(camera()).toBe(false);
  expect(recorder.running()).toBeNull();
  expect(recorder.takes).toEqual([]);
});
