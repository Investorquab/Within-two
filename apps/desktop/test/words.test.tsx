import type { CameraCount, Session, Step } from '@within-two/core';
import type { ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { AllTerms } from '../src/screens/AllTerms.tsx';
import { Home } from '../src/screens/Home.tsx';
import { Key } from '../src/screens/Key.tsx';
import { Ready } from '../src/screens/Ready.tsx';
import { Replay } from '../src/screens/Replay.tsx';
import { aboutShortcut, Result } from '../src/screens/Result.tsx';
import { Settings } from '../src/screens/Settings.tsx';
import { SittingScreen } from '../src/screens/SittingScreen.tsx';
import type { View } from '../src/screens/sitting.ts';
import type { Framing, Trouble } from '../src/screens/source.ts';
import { ADVICE, type Demo, HELP } from '../src/screens/words.ts';

const nothing = () => {};

/** Everything a person can read or a screen reader can say. */
const words = (screen: ReactElement): string => {
  const html = renderToStaticMarkup(screen);
  const said = [...html.matchAll(/(?:aria-label|placeholder|title|alt)="([^"]*)"/g)].map(([, text]) => text);
  return [html.replace(/<[^>]+>/g, ' '), ...said].join(' ').replaceAll('&#x27;', "'").replace(/\s+/g, ' ');
};

const seen = (count: number, unclear: CameraCount['unclear'] = null): CameraCount => ({
  breaths: Array.from({ length: count }, (_, i) => (i * 60) / count + 0.5),
  rate: unclear ? null : count,
  unclear,
});

function view(step: Step, minutes: number, more: Partial<View> = {}, session: Partial<Session> = {}): View {
  return {
    session: {
      kind: 'someone',
      step,
      left: false,
      stoppedBy: null,
      minutes: Array.from({ length: minutes }, (_, i) => ({ start: 100 + i * 100, yours: 16 + i * 2 })),
      ...session,
    },
    now: 130,
    picture: {} as MediaStream,
    framing: 'ok',
    trouble: null,
    ready: 'clear',
    waitingSince: 100,
    live: [],
    seen: [],
    waves: [],
    takes: [],
    skipped: false,
    ...more,
  };
}

type Kept = 'yes' | 'no' | 'failed' | null;
const screen = (v: View, demo: Demo | null = null, kept: Kept = null) => (
  <SittingScreen
    view={v}
    demo={demo}
    speed={1}
    act={nothing}
    onStart={nothing}
    onSkip={nothing}
    onRetry={nothing}
    onHome={nothing}
    onChangeKey={nothing}
    onOpen={nothing}
    onKeep={nothing}
    onDontKeep={nothing}
    onAgain={nothing}
    kept={kept}
  />
);
const show = (v: View) => words(screen(v));

/** Every screen the person in the chair can see before the first count is typed in. */
const beforeTelling: [string, View][] = [
  ['the first minute', view('minute', 1)],
  ['the first count', view('count', 1)],
  ['ready', view('check', 0)],
  ['carrying on anyway', view('check', 0, { ready: 'anyway', framing: 'moving' })],
  ['after leaving the picture', view('check', 0, { ready: 'no' }, { left: true })],
  ['back in the picture', view('check', 0, {}, { left: true })],
  ['the minute after that', view('minute', 1, {}, { left: true })],
  ...Object.keys(ADVICE).map((framing): [string, View] => [
    `advice: ${framing}`,
    view('check', 0, { ready: 'no', framing: framing as Framing }),
  ]),
  ...Object.keys(HELP).map((what): [string, View] => [
    `trouble: ${what}`,
    view('check', 0, { ready: 'no', trouble: { what: what as Trouble } }),
  ]),
];

describe('nothing gives the first minute away', () => {
  it('the screen is the same just before it and while it runs, hand and all', () => {
    // What the button looks like may change. That's how the learner knows that it was pressed.
    const drawn = (v: View, demo?: Demo) =>
      renderToStaticMarkup(screen(v, demo)).replace(/ (aria-label|aria-pressed|class)="[^"]*"/g, '');
    const waiting = view('check', 0, { waitingSince: 87 });
    expect(drawn(waiting)).toMatch(/rotate\(258\)/);
    expect(drawn(view('minute', 1, { waitingSince: 87 }))).toBe(drawn(waiting));
    // Nor when a minute was lost, which it says until the one after it is over.
    const again = view('check', 0, { waitingSince: 87 }, { left: true });
    expect(drawn(again)).toContain('They left the picture, so once more:');
    expect(drawn(view('minute', 1, { waitingSince: 87 }, { left: true }))).toBe(drawn(again));
    // In the demo too, though a minute can be skipped there some seconds later.
    const at = (now: number) => ({ now, waitingSince: 87 });
    expect(drawn(view('minute', 1, at(104)), 'made up')).toBe(drawn(view('check', 0, at(104)), 'made up'));
    expect(drawn(view('minute', 1, at(105)), 'made up')).not.toBe(
      drawn(view('check', 0, at(105)), 'made up'),
    );
  });

  it.each(beforeTelling)('%s', (_, v) => {
    expect(show(v)).not.toMatch(/breath|respirat|inhale|exhale|lungs?|count (their|your|his|her)|told|tell/i);
    // Nor that a count begins, or that this is the first of two.
    expect(show(v)).not.toMatch(/\bfirst\b|\bstart|\bbegin|double/i);
  });

  it('and the telling comes before the second', () => {
    expect(show(view('tell', 1))).toContain("I'm going to count your breathing for one minute.");
  });
});

describe('the camera', () => {
  const camera = (step: Step, picture: MediaStream | null) =>
    show(view(step, 2, { picture, seen: [seen(17), seen(17)] }));
  const on = {} as MediaStream;

  it('is never on without "Measuring" and Stop', () => {
    for (const step of ['check', 'minute', 'count', 'tell', 'result', 'replay'] as const) {
      expect(camera(step, on)).toContain('Measuring');
      expect(camera(step, on)).toContain('Stop');
    }
    expect(camera('result', null)).not.toMatch(/Measuring|Camera off|Stop/);
    expect(camera('result', null)).toContain('Finish');
  });
});

describe('the drawn person', () => {
  const watch = /<div class="dial.*?<\/svg><\/div>/s;
  const html = (
    step: Step,
    minutes: number,
    demo: Demo | null,
    kind: Session['kind'],
    more: Partial<View> = {},
  ) => renderToStaticMarkup(screen(view(step, minutes, more, { kind }), demo));
  const minutes = [
    ['check', 0, 'someone'],
    ['minute', 1, 'someone'],
    ['minute', 2, 'someone'],
    ['minute', 1, 'yourself'],
  ] as const;

  it.each(minutes)(
    'sits beside the watch in the demo, where a real one would: %s %i, %s',
    (step, n, kind) => {
      const demo = html(step, n, kind === 'yourself' ? 'recorded' : 'made up', kind);
      expect(demo).toContain('In this demo, this is who you count.');
      expect(demo.includes('The chest moves as somebody really breathed.')).toBe(kind === 'yourself');
      expect(demo.match(/<video/g)).toHaveLength(1);
      expect(watch.exec(demo)?.[0]).not.toContain('<video');
      expect(watch.exec(demo)?.[0]).toBe(watch.exec(html(step, n, null, kind))?.[0]);
      // The link has its place from the start, and is only there to see during a minute.
      expect(demo).toContain(`data-shown="${step === 'minute' && n === 1}">Skip to the end`);
    },
  );

  it.each(minutes)('is nowhere with a camera, and neither is its picture: %s %i, %s', (step, n, kind) => {
    expect(html(step, n, null, kind)).not.toMatch(/<video|demo|Skip/);
  });

  it('goes away when the end is skipped, and the next screen asks for any number', () => {
    const skipped = { skipped: true };
    expect(html('minute', 1, 'made up', 'someone', skipped)).not.toMatch(/<video|Skip/);
    expect(html('count', 1, 'made up', 'someone', skipped)).toContain(
      'You skipped the end, so any number will do.',
    );
    expect(html('count', 1, 'made up', 'someone')).not.toContain('any number will do');
  });
});

describe('the top of the window', () => {
  it.each([
    ['made up', 'Demo. A drawing and a made-up signal. No camera, and nothing is sent.'],
    ['recorded', 'Demo. A drawing and a real, recorded SmartSpectra signal. No camera, and nothing is sent.'],
  ] as const)('says that the signal is %s, on every screen of it', (demo, label) => {
    for (const step of ['agree', 'check', 'minute', 'count', 'finish', 'stopped'] as const) {
      expect(words(screen(view(step, 1), demo))).toContain(label);
    }
    for (const kind of ['someone', 'yourself'] as const) {
      expect(
        words(<Ready kind={kind} demo={demo} onNext={nothing} onBack={nothing} onHome={nothing} />),
      ).toContain(label);
    }
  });
  it('says nothing of the kind with a camera', () => {
    for (const step of ['agree', 'check', 'minute', 'count', 'finish', 'stopped'] as const) {
      expect(show(view(step, 1))).not.toMatch(/demo/i);
    }
  });
});

describe('after "Keep the numbers?"', () => {
  const after = (kept: Kept, kind: Session['kind']) =>
    words(screen(view('finish', 1, {}, { kind }), null, kept));
  it('offers another go, with somebody new if there were two', () => {
    expect(after('no', 'yourself')).toContain('Another go? Nothing was kept. Count again Home');
    expect(after('yes', 'yourself')).toContain('The numbers are on this computer. Count again Home');
    expect(after('no', 'someone')).toContain('It works best with somebody new.');
    expect(after('no', 'someone')).toContain('Count someone else Home');
  });
  it('asks again when they could not be kept', () => {
    expect(after('failed', 'someone')).toContain('Keep the numbers?');
    expect(after('failed', 'someone')).toContain("That didn't work, so nothing was kept.");
  });
  it('says everything that would be kept', () => {
    expect(after(null, 'someone')).toContain(
      "if you both want that: the day, your count, the camera's, and that you were two. No name.",
    );
    expect(after(null, 'yourself')).toContain(
      "the day, your count, the camera's, and that you were on your own. No name.",
    );
  });
});

describe('the live line', () => {
  const line = (kind: 'someone' | 'yourself', demo: Demo | null = null) =>
    renderToStaticMarkup(
      screen(
        view(
          'check',
          0,
          {
            live: [
              [1, 0],
              [2, 1],
              [3, 0],
            ],
          },
          { kind },
        ),
        demo,
      ),
    );
  it('is drawn for somebody on their own, with a word about it', () => {
    expect(line('yourself')).toContain('dial-wave');
    expect(line('yourself')).toContain('The red line is your breathing, live.');
  });
  it("isn't theirs in the demo, and the screen says so", () => {
    expect(line('yourself', 'made up')).toContain('The red line is made up, like the person.');
    expect(line('yourself', 'recorded')).toContain('The red line is somebody&#x27;s real breathing');
    expect(line('yourself', 'made up') + line('yourself', 'recorded')).not.toContain('your breathing, live');
  });
  it('is not drawn with somebody else on camera, whatever the session says', () => {
    expect(line('someone')).not.toContain('dial-wave');
    expect(line('someone')).not.toContain('red line');
  });
});

describe('the person on camera is told', () => {
  const text = show(view('agree', 0, { picture: null }));
  it.each([
    'count your breathing twice: once without saying when, and once after telling you',
    'The camera measures your breathing the whole time',
    'never saved or sent',
    'The measurements go to Presage in the US',
    'while the account used here is open and up to 60 days longer',
    'Once they no longer point to you, it may keep them for good',
    'You can ask it to delete them',
    "Anthropic's AI summarises them for Presage, which can't be turned off",
    'All of it in detail',
    'Stop whenever you like',
    'not medical advice',
    "I'm 18 or over and I agree",
    'No thanks',
  ])('%s', (sentence) => {
    expect(text).toContain(sentence);
  });
});

const home = (problem: string | null, windows: boolean) =>
  words(
    <Home
      kept={[]}
      demo={false}
      problem={problem}
      windows={windows}
      onBegin={nothing}
      onDemo={nothing}
      onSettings={nothing}
      onOpenFeatures={nothing}
    />,
  );

const settings = (camera: string | null) =>
  words(
    <Settings
      version="1"
      demo={false}
      hasKey
      kept={[{ day: '2026-12-24', kind: 'yourself', minutes: [{ yours: 16, camera: 17 }] }]}
      camera={camera}
      onCamera={nothing}
      onChangeKey={nothing}
      onForget={async () => {}}
      onTerms={nothing}
      onOpen={nothing}
      onBack={nothing}
      onHome={nothing}
    />,
  );

it("doesn't call the picked camera missing before the list of cameras is in", () => {
  expect(settings('My webcam')).toContain('My webcam');
  expect(settings('My webcam')).not.toMatch(/not plugged in|No camera found/);
});

// By Presage's policy, its documentation and what the app itself does.
it.each([
  ['what is measured and sent', /To Presage, in the United States: the breathing rate and chest movement/],
  ['when the sessions were', /when each session started and ended/],
  ['what tells one computer from another', /session and device identifiers and your IP address/],
  ['that an AI reads it', /passes the measurements to Anthropic/],
  ['how long it is kept', /up to 60 days after it closes.* for up to a year.* for up to seven/],
  ['what is kept for good', /kept for good, for research and to train Presage's own models/],
  ['how to have it deleted', /support@presagetech\.com/],
])('says in the terms %s', (_, said) => {
  expect(words(<AllTerms />)).toMatch(said);
});

const results: [string, View][] = [
  ['a change', view('result', 2, { seen: [seen(17), seen(14)] })],
  ['no change', view('result', 2, { seen: [seen(17), seen(17)] })],
  ['one unclear', view('result', 2, { seen: [seen(17), seen(9, 'unsure')] })],
  ['the signal dropped', view('result', 2, { seen: [seen(4, 'dropped'), seen(14)] })],
  ['marks and rate apart', view('result', 2, { seen: [seen(17), seen(20, 'disagree')] })],
  ['still counting', view('result', 2, { seen: [seen(17)] })],
];
/** One minute on their own that the camera couldn't count. */
const noAnswer = (why: CameraCount['unclear'], rate: number | null = 20.6) =>
  view(
    'replay',
    1,
    {
      seen: [{ ...seen(17, why), rate }],
      waves: [[0, 30, 60].map((at) => [at, 0.5] as const)].map((l) => l.map(([a, b]) => [a, b])),
    },
    { kind: 'yourself' },
  );
const result = (v: View) => words(<Result view={v} revealed onRevealed={nothing} onReplay={nothing} />);

describe('no health claims and no marks out of ten', () => {
  const screens: [string, string][] = [
    ...(['agree', 'check', 'minute', 'count', 'tell', 'finish', 'stopped', 'declined'] as const).map(
      (step): [string, string] => [step, show(view(step, step === 'tell' ? 1 : 0))],
    ),
    ...beforeTelling.map(([name, v]): [string, string] => [name, show(v)]),
    ...results.map(([name, v]): [string, string] => [`result: ${name}`, result(v)]),
    ['another go', words(screen(view('finish', 2), null, 'yes'))],
    ...([null, 'made up', 'recorded'] as const).map((demo): [string, string] => [
      `watch it back${demo ? `, ${demo}` : ''}`,
      words(<Replay view={results[0]?.[1] as View} demo={demo} speed={1} onBack={nothing} />),
    ]),
    ...(['dropped', 'unsure', 'disagree'] as const).map((why): [string, string] => [
      `watch a minute back that has no answer: ${why}`,
      words(<Replay view={noAnswer(why)} demo={null} speed={1} onBack={nothing} />),
    ]),
    ['settings', settings(null)],
    ['home', home(null, true)],
    ['home without the library, on Windows', home('It said no.', true)],
    ['home without the library, elsewhere', home('It said no.', false)],
    ...(['someone', 'yourself'] as const).map((kind): [string, string] => [
      `before the camera: ${kind}`,
      words(<Ready kind={kind} demo={null} onNext={nothing} onBack={nothing} onHome={nothing} />),
    ]),
    [
      'key',
      words(
        <Key
          demo={false}
          onOpen={nothing}
          onTerms={nothing}
          onSave={async () => 'saved'}
          onDone={nothing}
          onDemo={nothing}
          onBack={nothing}
          onHome={nothing}
        />,
      ),
    ],
  ];
  it.each(screens)('%s', (_, text) => {
    expect(text.length).toBeGreaterThan(5);
    expect(text).not.toMatch(
      /diagnos|disease|symptom|patient|healthy|normal|\b(high|low)\b|breath\w* too (fast|slow)|\bpass(ed)?\b|\bfail|score|accura/i,
    );
  });
});

describe('the result', () => {
  it('says what changed, and what each count was worth', () => {
    const text = result(results[0]?.[1] as View);
    expect(text).toContain('Three fewer breaths once they were told');
    expect(text).toContain('The camera can be a breath out itself, so this may be chance.');
    expect(text).toContain('You: one fewer');
    expect(text).toContain('You: four more');
    expect(text).toContain('Within two');
    expect(text).toContain('Outside two');
    expect(text).toContain(
      'would have said 16 or 20, depending on when you started. The full minute had 17.',
    );
  });

  it("doesn't compare when a minute wasn't clear, and says why", () => {
    const text = result(results[2]?.[1] as View);
    expect(text).toContain('No comparison this time');
    expect(text).toContain("One of the minutes wasn't clear enough");
    const neither = result(view('result', 2, { seen: [seen(9, 'unsure'), seen(4, 'dropped')] }));
    expect(neither).toContain('Neither minute was clear enough');
    expect(text).toContain("The camera wasn't sure enough");
    expect(text).toContain('No answer');
    expect(text).not.toContain('fewer breaths');
  });

  it("doesn't put a big change down to chance, nor find one where there is none", () => {
    for (const [first, second] of [
      [20, 14],
      [17, 17],
    ] as const) {
      const text = result(view('result', 2, { seen: [seen(first), seen(second)] }));
      expect(text).toContain('One person, two minutes. It shows what happened here, not a rule.');
      expect(text).not.toContain('chance');
    }
  });

  it.each(['no credit', 'offline', 'key refused', 'too slow', 'no camera', 'stuck'] as const)(
    'says what ended the last minute early: %s',
    (what) => {
      const cut = { seen: [seen(17), seen(6, 'dropped')], trouble: { what } };
      const alone = { seen: [seen(6, 'dropped')], trouble: { what } };
      for (const text of [
        result(view('result', 2, cut)),
        result(view('result', 1, alone, { kind: 'yourself' })),
      ]) {
        expect(text).toContain(`${HELP[what].title}. ${HELP[what].text}`);
        expect(text).not.toContain('The signal dropped out');
        expect(text).not.toContain("The camera wasn't sure");
      }
    },
  );

  it("doesn't mention trouble that came too late to matter", () => {
    const late = view('result', 2, { seen: [seen(17), seen(17)], trouble: { what: 'offline' } });
    expect(result(late)).not.toContain(HELP.offline.title);
  });

  it('leaves the shortcut out when the first minute was unclear', () => {
    expect(result(results[3]?.[1] as View)).not.toContain('The shortcut');
  });

  it('waits until both minutes are counted', () => {
    expect(result(results[5]?.[1] as View)).toContain('One moment');
  });

  it('copes with a lost count', () => {
    const v = view('result', 2, { seen: [seen(17), seen(14)] });
    const lost = {
      ...v,
      session: { ...v.session, minutes: v.session.minutes.map((m) => ({ ...m, yours: null })) },
    };
    expect(result(lost)).toContain('You lost count');
    expect(result(lost)).not.toContain('No answer');
  });

  it('says what to do about a minute on your own that has no answer', () => {
    const alone = (camera: CameraCount, yours: number | null) =>
      result(view('result', 1, { seen: [camera] }, { kind: 'yourself', minutes: [{ start: 100, yours }] }));
    expect(alone(seen(17), 16)).toContain('An exam for nurse aides allows two breaths either way.');
    expect(alone(seen(17), 16)).not.toContain('The camera can be a breath out itself.');
    expect(alone(seen(17), 14)).toContain('Too close to call');
    expect(alone(seen(17), 14)).toContain('The camera can be a breath out itself.');
    // The camera did get an answer here, so it's them and not the camera who has none.
    expect(alone(seen(17), null)).toContain('You lost count The camera got 17. Watch it back');
    expect(alone(seen(17), null)).not.toMatch(/no answer/i);
    expect(alone(seen(4, 'dropped'), 16)).toContain("there's nothing to check your number against");
    expect(alone(seen(4, 'dropped'), 16)).toContain('Watch it back and count once more');
  });
});

describe('watching a minute back that has no answer', () => {
  const back = (v: View, demo: Demo | null = null) =>
    renderToStaticMarkup(<Replay view={v} demo={demo} speed={1} onBack={nothing} />);
  const said = (v: View) => words(<Replay view={v} demo={null} speed={1} onBack={nothing} />);

  it("says what didn't fit, and marks nothing", () => {
    expect(back(noAnswer('disagree'))).not.toContain('dial-mark"');
    const text = said(noAnswer('disagree'));
    expect(text).toContain('Count it again yourself.');
    expect(text).toContain('Marks, not used 17');
    expect(text).toContain(
      "Presage's own rate was 20.6 a minute. The marks and Presage's own rate didn't agree",
    );
    expect(text).not.toMatch(/Camera, whole minute|so far/);
  });

  it('has no rate to show when Presage never was sure of one', () => {
    expect(said(noAnswer('unsure', null))).not.toContain('rate was');
    expect(said(noAnswer('unsure', null))).toContain("The camera wasn't sure enough.");
  });

  it('draws the person again in a demo, and says when a real video is missing', () => {
    expect(back(noAnswer('unsure'), 'recorded')).toContain('<canvas');
    expect(back(noAnswer('unsure'))).not.toContain('<canvas');
    expect(back(noAnswer('unsure'))).toContain('No video for this minute');
  });
});

it.each([
  [[4, 5, 4, 4], 'said 16 or 20, depending on when you started. The full minute had 17.'],
  [[5, 3, 4, 4], 'said 12, 16 or 20, depending on when you started. The full minute had 16.'],
  [[4, 4, 4, 4], "worked this time. Miss one breath, though, and you're four out."],
])('says what the shortcut does with %j breaths a quarter', (quarters, text) => {
  const breaths = quarters.flatMap((count, q) => Array.from({ length: count }, (_, i) => 15 * q + 1 + 2 * i));
  expect(aboutShortcut(breaths)).toBe(`Counting 15 seconds and multiplying by four would have ${text}`);
});
