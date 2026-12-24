import { isWholeCount } from '@within-two/core';
import {
  type Chimes,
  CountBox,
  Dial,
  lessMotion,
  makeChimes,
  Tally,
  useSeconds,
  wholeNumber,
} from '@within-two/ui';
import { useEffect, useRef, useState } from 'react';
import { CLIPS, type Clip } from './clips.ts';
import { Drawing } from './Drawing.tsx';
import { LINKS } from './links.ts';
import { verdict } from './verdict.ts';

type Stage = 'ready' | 'counting' | 'asking' | 'result' | 'replay';

/** Seconds the marks take to go round once at the result. */
const FILL = 2.2;

/** Count the person in the watch, then see every breath marked. */
export function Challenge() {
  const [index, setIndex] = useState(0);
  const [stage, setStage] = useState<Stage>('ready');
  const [text, setText] = useState('');
  const [asked, setAsked] = useState(false);
  /** The last mark is in. Until then the words don't say how it went. */
  const [landed, setLanded] = useState(false);
  /** Counts the times the clip has been started. */
  const [run, setRun] = useState(0);
  const hero = useRef<HTMLDivElement>(null);
  const chimes = useRef<Chimes | null>(null);
  const clip = CLIPS[index] ?? CLIPS[0];
  const next = CLIPS[index + 1];

  useEffect(() => () => chimes.current?.close(), []);

  const go = (to: Stage) => {
    setStage(to);
    // On a phone the buttons sit below the watch, so it may have scrolled away.
    const narrow = window.matchMedia('(max-width: 860px)').matches;
    if (narrow) hero.current?.scrollIntoView({ behavior: lessMotion() ? 'auto' : 'smooth' });
  };
  const start = () => {
    chimes.current ??= makeChimes();
    chimes.current.wake();
    setText('');
    setAsked(false);
    setRun(run + 1);
    go('counting');
  };
  const timeUp = () => {
    chimes.current?.ring(2);
    go('asking');
    // Ready to type, but not on a phone, where the keyboard would cover the page.
    if (window.matchMedia('(pointer: fine)').matches) hero.current?.querySelector('input')?.focus();
  };
  const good = isWholeCount(wholeNumber(text));
  const check = () => {
    if (!good) return setAsked(true);
    setLanded(false);
    go('result');
  };
  const replay = () => {
    setRun(run + 1);
    go('replay');
  };
  const another = () => {
    setIndex(index + 1);
    setRun(0);
    setText('');
    setAsked(false);
    go('ready');
  };

  const { good: right, title, text: said } = verdict(Number(text), clip.tops.length, clip.seconds);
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
      onClick={another}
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
              {stage === 'counting'
                ? 'Count in your head, or press + on every breath.'
                : 'Time. What did you get?'}
            </p>
            <button type="button" className="link" onClick={start}>
              Start again
            </button>
          </>
        )}
        {over && (
          <div data-shown={landed}>
            <p className="lead">{said}</p>
            <p className="buttons">{replayFirst ? [watchItBack, onward] : [onward, watchItBack]}</p>
          </div>
        )}
      </section>

      <Watch
        key={index}
        clip={clip}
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
              problem={asked && !good ? 'A whole number, 1 or more.' : undefined}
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

interface WatchProps {
  clip: Clip;
  stage: Stage;
  run: number;
  yours: number;
  /** The clip has really started. */
  onBegin: () => void;
  onTime: () => void;
  /** Every breath has its mark. */
  onLanded: () => void;
}

function Watch({ clip, stage, run, yours, onBegin, onTime, onLanded }: WatchProps) {
  const { seconds, tops } = clip;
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
      <Drawing clip={clip} at={waiting ? null : at} still={still} hidden={result} />
      {result && (
        <>
          <Tally yours={yours} name="Marks" count={tops.filter((top) => top <= shown).length} />
          <p>in {seconds} seconds</p>
        </>
      )}
    </Dial>
  );
}
