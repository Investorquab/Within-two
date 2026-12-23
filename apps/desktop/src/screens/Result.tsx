import {
  type CameraCount,
  change,
  grade,
  headline,
  type Minute,
  ownHeadline,
  shortcut,
  VERDICT,
  WHY_UNCLEAR,
} from '@within-two/core';
import { Dial } from '@within-two/ui';
import { useEffect, useRef, useState } from 'react';
import type { View } from './sitting.ts';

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
  const length = minutes.length * (FILL + PAUSE);
  const at = useSeconds(settled && !revealed, length, onRevealed);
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
  const title = alone ? ownHeadline(grade(minutes[0]?.yours ?? null, first)) : headline(by);
  const note = alone
    ? 'Care assistants in training have to be within two breaths of the examiner.'
    : by === null
      ? "One of the minutes wasn't clear enough, so the two can't be compared."
      : 'One person, two minutes. It shows what happened here, not a rule.';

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
        filled={done ? 1 : at / FILL}
        shortcut={done}
      />
      {second && (
        <Watch
          title="Told first"
          text="Same person, a moment later."
          minute={minutes[1] as Minute}
          seen={second}
          filled={done ? 1 : (at - FILL - PAUSE) / FILL}
        />
      )}
      <aside data-shown={done}>
        {!first.unclear && (
          <>
            <h2>The shortcut</h2>
            <p>
              Counting 15 seconds and multiplying by four would have given {either(shortcut(first.breaths))},
              depending on when you started.
            </p>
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
  /** From 0 to 1. */
  filled: number;
  shortcut?: boolean;
}

/** One minute as a watch, a mark at every breath, beside what the learner counted. */
function Watch({ title, text, minute, seen, filled, shortcut }: WatchProps) {
  const to = 60 * Math.min(1, Math.max(0, filled));
  const yours = minute.yours ?? null;
  const { verdict } = grade(yours, seen);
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
              <b>Not clear enough</b>
            </p>
            <p>{WHY_UNCLEAR[seen.unclear]}</p>
          </div>
        </Dial>
      ) : (
        <Dial
          label={complete ? `The camera counted ${seen.breaths.length}` : 'Counting the breaths'}
          marks={seen.breaths}
          shownTo={to}
          shortcut={shortcut}
        >
          {filled > 0 && (
            <>
              <p className="dial-number">{seen.breaths.filter((mark) => mark <= to).length}</p>
              <p>by the camera</p>
            </>
          )}
        </Dial>
      )}
      <div className="watch-bottom" data-shown={complete}>
        <p>{yours === null ? 'You lost count' : 'You counted'}</p>
        {yours !== null && <p className="yours">{yours}</p>}
        <p className={verdict === 'outside' ? 'verdict verdict-outside' : 'verdict'}>{VERDICT[verdict]}</p>
      </div>
    </section>
  );
}

/** "16", "16 or 20", "12, 16 or 20" */
export function either(all: number[]): string {
  const each = [...new Set(all)].sort((a, b) => a - b).map(String);
  return each.length < 2 ? each.join() : `${each.slice(0, -1).join(', ')} or ${each.at(-1)}`;
}

/** Seconds since it began, until `length`. Jumps to the end for people who prefer less motion. */
function useSeconds(running: boolean, length: number, onEnd: () => void): number {
  const [at, setAt] = useState(0);
  const end = useRef(onEnd);
  end.current = onEnd;
  useEffect(() => {
    if (!running) return;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const began = performance.now() - (still ? length * 1000 : 0);
    let frame = 0;
    const step = () => {
      const seconds = (performance.now() - began) / 1000;
      setAt(seconds);
      if (seconds < length) frame = requestAnimationFrame(step);
      else end.current();
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [running, length]);
  return at;
}
