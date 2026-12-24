import { isWholeCount } from '@within-two/core';
import {
  type Chimes,
  CountBox,
  Dial,
  lessMotion,
  makeChimes,
  stepped,
  Tally,
  useSeconds,
  wholeNumber,
} from '@within-two/ui';
import { useEffect, useRef, useState } from 'react';
import { breathe, CLIPS, type Clip } from './clips.ts';
import { Drawing } from './Drawing.tsx';
import { LINKS } from './links.ts';
import { inARow, verdict } from './verdict.ts';

type Stage = 'ready' | 'counting' | 'asking' | 'result' | 'replay';

/** Seconds the marks take to go round once at the result. */
const FILL = 2.2;

/** Count the person in the watch, then see every breath marked. */
export function Challenge() {
  const [index, setIndex] = useState(0);
  const clip = CLIPS[index] ?? CLIPS[0];
  const next = CLIPS[index + 1];
  /** The second at the top of each breath in this round. */
  const [tops, setTops] = useState(() => breathe(clip));
  const [stage, setStage] = useState<Stage>('ready');
  const [text, setText] = useState('');
  const [asked, setAsked] = useState(false);
  /** The last mark is in. Until then the words don't say how it went. */
  const [landed, setLanded] = useState(false);
  /** Counts the times the clip has been started. */
  const [run, setRun] = useState(0);
  const hero = useRef<HTMLDivElement>(null);
  const chimes = useRef<Chimes | null>(null);
  /** Rounds in a row that were right. */
  const [streak, setStreak] = useState(0);

  useEffect(() => () => chimes.current?.close(), []);
  useCounting(stage === 'counting', () => setText((text) => stepped(text, 1)));
  // What had the focus is often gone on the next screen. It goes to what comes next, so the whole game can
  // be played from the keyboard.
  useEffect(() => {
    if (!run && !index) return;
    // Not into the number on a phone, where the keyboard would cover the page.
    const typing = window.matchMedia('(pointer: fine)').matches;
    const to = {
      ready: '.hero-words .button',
      counting: '.count-box button:last-child',
      asking: typing ? 'input' : '',
      result: landed ? '.hero-words .button' : '',
      replay: '',
    }[stage];
    if (to) hero.current?.querySelector<HTMLElement>(to)?.focus({ preventScroll: true });
  }, [stage, run, index, landed]);

  const go = (to: Stage) => {
    setStage(to);
    // On a phone the buttons sit below the watch, so it may have scrolled away.
    const narrow = window.matchMedia('(max-width: 860px)').matches;
    if (narrow) hero.current?.scrollIntoView({ behavior: lessMotion() ? 'auto' : 'smooth' });
  };
  const start = () => {
    chimes.current ??= makeChimes();
    chimes.current.wake();
    setTops(breathe(clip));
    setText('');
    setAsked(false);
    setRun(run + 1);
    go('counting');
  };
  const timeUp = () => {
    chimes.current?.ring(2);
    go('asking');
  };
  const good = isWholeCount(wholeNumber(text));
  const check = () => {
    if (!good) return setAsked(true);
    setLanded(false);
    setStreak(right ? streak + 1 : 0);
    go('result');
  };
  const replay = () => {
    setRun(run + 1);
    go('replay');
  };
  const another = (next: Clip) => {
    setIndex(index + 1);
    setTops(breathe(next));
    setRun(0);
    setText('');
    setAsked(false);
    go('ready');
  };

  const { good: right, title, text: said } = verdict(Number(text), tops.length, clip.seconds);
  const over = stage === 'result' || stage === 'replay';
  // After a miss, seeing it comes before the next one.
  const replayFirst = !right && stage === 'result';
  const watchItBack = (
    <button
      type="button"
      key="back"
      className={replayFirst ? 'button' : 'button button-plain'}
      onClick={replay}
    >
      Watch it back
    </button>
  );
  const onward = next ? (
    <button
      type="button"
      key="next"
      className={replayFirst ? 'button button-plain' : 'button'}
      onClick={() => another(next)}
    >
      {clip.next}
    </button>
  ) : (
    <a key="next" className={replayFirst ? 'button button-plain' : 'button'} href="#app">
      Now count a real person
    </a>
  );
  return (
    <div className="hero" data-stage={stage} ref={hero}>
      <section className="hero-words" aria-live="polite">
        <h1>
          {over
            ? landed
              ? title
              : 'Breath by breath'
            : clip.seconds < 60
              ? 'Count my breathing'
              : 'Count the whole minute'}
        </h1>
        {stage === 'ready' && (
          <>
            <p className="lead">{clip.intro}</p>
            <button type="button" className="button" onClick={start}>
              Start the clock
            </button>
            {index === 0 && <p className="small">No camera, nothing to install.</p>}
          </>
        )}
        {(stage === 'counting' || stage === 'asking') && (
          <>
            <p className="lead">
              {stage === 'counting' ? (
                <>
                  Count in your head, or press + on every breath.
                  <span className="keys"> The space bar works too.</span>
                </>
              ) : (
                'Time. What did you get?'
              )}
            </p>
            <button type="button" className="link" onClick={start}>
              Start again
            </button>
          </>
        )}
        {over && (
          <div data-shown={landed}>
            <p className="lead">
              {inARow(streak)}
              {said}
            </p>
            <p className="buttons">{replayFirst ? [watchItBack, onward] : [onward, watchItBack]}</p>
            <p>
              <button type="button" className="link" onClick={start}>
                Go again
              </button>
            </p>
          </div>
        )}
      </section>

      <Watch
        key={index}
        clip={clip}
        tops={tops}
        stage={stage}
        run={run}
        yours={Number(text)}
        onBegin={() => chimes.current?.ring(1)}
        onTime={timeUp}
        onLanded={() => setLanded(true)}
      />

      <section className="hero-count">
        {over ? (
          !next && (
            <p className="rule" data-shown={landed}>
              A drawing breathes the same whatever you tell it. People don't. In{' '}
              <a href={LINKS.study}>one study</a>, those who were told that their breathing would be counted
              breathed about two breaths a minute slower.
            </p>
          )
        ) : (
          <>
            <CountBox
              label="How many did you count?"
              value={text}
              onChange={setText}
              onEnter={stage === 'asking' ? check : undefined}
              problem={asked && !good ? 'A whole number from 1 to 60.' : undefined}
            />
            {stage === 'asking' ? (
              <button type="button" className="button" onClick={check}>
                Check my count
              </button>
            ) : (
              <p className="rule">
                Nurse aides in Northern California can be tested on this. Two breaths out is the most they're
                allowed.
              </p>
            )}
          </>
        )}
      </section>
      <p className="stand-in">This one is a drawing, not a filmed person.</p>
    </div>
  );
}

/** Counts a breath for the space bar or the plus key, wherever on the page they are pressed. */
function useCounting(on: boolean, oneMore: () => void) {
  const latest = useRef(oneMore);
  latest.current = oneMore;
  useEffect(() => {
    if (!on) return;
    const press = (event: KeyboardEvent) => {
      const { key, target, repeat } = event;
      // Held with one of these, the plus key makes the page larger. The number box has already dealt with it.
      if (event.ctrlKey || event.metaKey || event.altKey || event.defaultPrevented) return;
      // A button with the focus is pressed by the space bar anyway.
      const pressed = target instanceof Element && target.closest('button, a');
      if (key !== '+' && key !== '=' && (key !== ' ' || pressed)) return;
      event.preventDefault();
      if (!repeat) latest.current();
    };
    window.addEventListener('keydown', press);
    return () => window.removeEventListener('keydown', press);
  }, [on]);
}

interface WatchProps {
  clip: Clip;
  tops: number[];
  stage: Stage;
  run: number;
  yours: number;
  /** The clip has really started. */
  onBegin: () => void;
  onTime: () => void;
  /** Every breath has its mark. */
  onLanded: () => void;
}

function Watch({ clip, tops, stage, run, yours, onBegin, onTime, onLanded }: WatchProps) {
  const { seconds } = clip;
  const [still, setStill] = useState(false);
  useEffect(() => setStill(lessMotion()), []);

  const running = stage === 'counting' || stage === 'replay';
  const at = useSeconds(running && run, seconds, () => stage === 'counting' && onTime());
  const filled = useSeconds(stage === 'result', FILL, onLanded, { still }) / FILL;

  const begun = stage === 'counting' && at > 0 && at < seconds;
  const begin = useRef(onBegin);
  begin.current = onBegin;
  // Every run rings, even one that starts straight after another.
  useEffect(() => {
    if (begun) begin.current();
  }, [begun, run]);

  const result = stage === 'result';
  const waiting = stage === 'ready';
  const shown = result ? filled * seconds : at;
  return (
    <Dial
      label={
        result
          ? `${tops.length} breaths in ${seconds} seconds`
          : waiting
            ? 'A person breathing, seen from the chin down'
            : `Second ${Math.floor(at)} of ${seconds}`
      }
      at={result ? undefined : waiting ? 0 : at % 60}
      until={seconds < 60 ? seconds : undefined}
      marks={result || stage === 'replay' ? tops : undefined}
      shownTo={shown}
      flash={begun && at < 0.3}
    >
      <Drawing clip={clip} tops={tops} at={waiting ? null : at} still={still} hidden={result} />
      {result && (
        <>
          <Tally yours={yours} name="Breaths" count={tops.filter((top) => top <= shown).length} />
          <p>in {seconds} seconds</p>
        </>
      )}
    </Dial>
  );
}
