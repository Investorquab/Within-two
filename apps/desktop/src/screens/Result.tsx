import {
  apartInWords,
  type CameraCount,
  type Compared,
  change,
  changed,
  compare,
  headline,
  type Minute,
  ownHeadline,
  shortcut,
  VERDICT,
  WHY_UNCLEAR,
} from '@within-two/core';
import { Dial, lessMotion, Tally, useSeconds } from '@within-two/ui';
import { useState } from 'react';
import type { View } from './sitting.ts';
import { HELP, type Help } from './words.ts';

/** Seconds each watch takes to fill, and the pause after it. */
const FILL = 3;
const PAUSE = 0.7;

interface Props {
  view: View;
  /** True once the watches have filled, so coming back from the video doesn't play it all again. */
  revealed: boolean;
  onRevealed: () => void;
  onReplay: () => void;
}

export function Result({ view, revealed, onRevealed, onReplay }: Props) {
  const { session, seen } = view;
  const { minutes, kind } = session;
  const settled = seen.length === minutes.length;
  // A minute the camera wasn't sure of has nothing to show, so nobody waits for it.
  const turns = seen.map(({ unclear }) => (unclear ? 0 : FILL + PAUSE));
  const length = turns.reduce((all, turn) => all + turn, 0);
  const [still] = useState(() => typeof window !== 'undefined' && lessMotion());
  const at = useSeconds(settled && !revealed, length, onRevealed, { still });
  const done = revealed || at >= length;
  const first = seen[0];
  const second = seen[1];

  if (!settled || !first) {
    return (
      <main className="result">
        <div className="result-title">
          <h1>One moment</h1>
        </div>
      </main>
    );
  }

  const alone = kind === 'yourself';
  const by = second ? change(first, second) : null;
  const results = seen.map((camera, i) => compare(minutes[i]?.yours ?? null, camera));
  const title = alone ? ownHeadline(results[0] as Compared) : headline(by);
  // Whatever hangs on a breath or two can also be the camera's doing.
  const close = results.some(({ verdict }) => verdict === 'only just' || verdict === 'too close');
  const itself = 'The camera can be a breath out itself';
  // What ended the last minute early. A minute that had enough of a signal already doesn't need it.
  const trouble = seen.at(-1)?.unclear && view.trouble ? HELP[view.trouble.what] : null;
  const note = alone
    ? first.unclear
      ? `The ${trouble ? 'measuring stopped early' : "camera wasn't sure"}, so there's nothing to check your number against. Watch it back and count once more: now you can pause.`
      : minutes[0]?.yours === null
        ? `The camera got ${first.breaths.length}. Watch it back and count along with the marks, then have another go.`
        : `An exam for nurse aides allows two breaths either way.${close ? ` ${itself}.` : ''}`
    : by === null
      ? seen.every(({ unclear }) => unclear)
        ? "Neither minute was clear enough, so there's nothing to compare. Watch them back and count together."
        : "One of the minutes wasn't clear enough, so the two can't be compared. Watch it back and count that one together."
      : changed(by) && Math.abs(by) < 4
        ? `One person, two minutes. ${itself}, so this may be chance.`
        : `One person, two minutes. It shows what happened here, not a rule.${close ? ` ${itself}.` : ''}`;
  const filled = (index: number): number => {
    const from = index ? (turns[0] ?? 0) : 0;
    if (done) return 1;
    return seen[index]?.unclear ? Number(at >= from) : (at - from) / FILL;
  };

  return (
    <main className={alone ? 'result result-alone' : 'result'}>
      <div className="result-title" data-shown={done} aria-live="polite">
        <h1>{done ? title : 'Breath by breath'}</h1>
        <p className="lead">{done ? note : ' '}</p>
      </div>
      <Watch
        title={alone ? 'Your minute' : 'Not told when'}
        text={alone ? 'You counted yourself.' : 'You held their wrist and counted.'}
        minute={minutes[0] as Minute}
        seen={first}
        trouble={alone ? trouble : null}
        filled={filled(0)}
        shortcut={done}
      />
      {second && (
        <Watch
          title="Told first"
          text="Same person, a moment later."
          minute={minutes[1] as Minute}
          seen={second}
          trouble={trouble}
          filled={filled(1)}
        />
      )}
      <aside data-shown={done}>
        {!first.unclear && (
          <>
            <h2 className="shortcut">The shortcut</h2>
            <p>{aboutShortcut(first.breaths)}</p>
          </>
        )}
        <button type="button" className="button result-next" onClick={onReplay} disabled={!done}>
          Watch it back
        </button>
      </aside>
    </main>
  );
}

interface WatchProps {
  title: string;
  text: string;
  minute: Minute;
  seen: CameraCount;
  /** What went wrong while it was measured, if anything. */
  trouble: Help | null;
  /** From 0 to 1. */
  filled: number;
  shortcut?: boolean;
}

/**
 * One minute as a watch, a mark at every breath. The learner's number is there from the start, and the
 * camera's climbs towards it.
 */
function Watch({ title, text, minute, seen, trouble, filled, shortcut }: WatchProps) {
  const to = 60 * Math.min(1, Math.max(0, filled));
  const yours = minute.yours ?? null;
  const { verdict, apart } = compare(yours, seen);
  const complete = filled >= 1;
  return (
    <section className="watch">
      <div className="watch-top">
        <h2>{title}</h2>
        <p>{text}</p>
      </div>
      {seen.unclear ? (
        <Dial label="No count from the camera for this minute" marks={[]}>
          <div className="dial-text" data-shown={complete}>
            <p>
              <b>{VERDICT[verdict]}</b>
            </p>
            <p>{trouble ? `${trouble.title}. ${trouble.text}` : WHY_UNCLEAR[seen.unclear]}</p>
            <p>{yours === null ? 'You lost count.' : `You counted ${yours}.`}</p>
          </div>
        </Dial>
      ) : (
        <Dial
          label={complete ? `The camera counted ${seen.breaths.length}` : 'Counting the breaths'}
          marks={seen.breaths}
          shownTo={to}
          shortcut={shortcut}
        >
          <Tally
            yours={yours}
            name="Camera"
            count={filled > 0 ? seen.breaths.filter((mark) => mark <= to).length : null}
          />
          <p className={verdict === 'outside' ? 'verdict verdict-outside' : 'verdict'} data-shown={complete}>
            <b>{apart === null ? VERDICT[verdict] : apartInWords(apart)}</b>
            {apart !== null && (
              <>
                <br />
                {VERDICT[verdict]}
              </>
            )}
          </p>
        </Dial>
      )}
    </section>
  );
}

/** What 15 seconds times four would have said. The four quarters can only agree when it's right. */
export function aboutShortcut(breaths: number[]): string {
  const said = [...new Set(shortcut(breaths))].sort((a, b) => a - b);
  const how = 'Counting 15 seconds and multiplying by four would have';
  if (said.length === 1) return `${how} worked this time. Miss one breath, though, and you're four out.`;
  const either = `${said.slice(0, -1).join(', ')} or ${said.at(-1)}`;
  return `${how} said ${either}, depending on when you started. The full minute had ${breaths.length}.`;
}
