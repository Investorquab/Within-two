import { isWholeCount } from '@within-two/core';
import { type Chimes, CountBox, Dial, lessMotion, makeChimes, useSeconds, wholeNumber } from '@within-two/ui';
import { useCallback, useEffect, useRef, useState } from 'react';
import { CLIPS, type Clip } from './clips.ts';
import { Drawing, Film } from './Moving.tsx';
import { verdict } from './verdict.ts';

type Stage = 'ready' | 'counting' | 'asking' | 'result' | 'replay';

/** Seconds the marks take to go round once at the result. */
const FILL = 1.6;

/** Count the person in the watch, then see every breath marked. */
export function Challenge() {
  const [index, setIndex] = useState(0);
  const [stage, setStage] = useState<Stage>('ready');
  const [text, setText] = useState('');
  const [asked, setAsked] = useState(false);
  /** Counts the times the clip has been started. */
  const [run, setRun] = useState(0);
  /** The film didn't load, so the drawing breathes at the same times instead. */
  const [broken, setBroken] = useState(false);
  const hero = useRef<HTMLDivElement>(null);
  const chimes = useRef<Chimes | null>(null);
  const clip = CLIPS[index] ?? CLIPS[0];
  const next = CLIPS[index + 1];
  const film = broken ? undefined : clip.film;

  useEffect(() => () => chimes.current?.close(), []);
  const onBroken = useCallback(() => setBroken(true), []);

  const go = (to: Stage) => {
    setStage(to);
    // On a phone the buttons sit below the watch, so it may have scrolled away. Tapping while the
    // page glides also stops it halfway.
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
  const check = () => (good ? go('result') : setAsked(true));
  const replay = () => {
    setRun(run + 1);
    go('replay');
  };
  const another = () => {
    setIndex(index + 1);
    setRun(0);
    setBroken(false);
    setText('');
    setAsked(false);
    go('ready');
  };

  const { title, text: said } = verdict(Number(text), clip.tops.length, clip.seconds);
  const over = stage === 'result' || stage === 'replay';
  return (
    <div className="hero" data-stage={stage} ref={hero}>
      <section className="hero-words" aria-live="polite">
        <h1>{over ? title : clip.seconds < 60 ? 'Count my breathing' : 'Count the whole minute'}</h1>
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
          <>
            <p className="lead">{said}</p>
            <p className="buttons">
              {next ? (
                <button type="button" className="button" onClick={another}>
                  {clip.next}
                </button>
              ) : (
                <a className="button" href="#app">
                  Now count a real person
                </a>
              )}
              <button type="button" className="button button-plain" onClick={replay}>
                Watch it back
              </button>
            </p>
          </>
        )}
      </section>

      <Watch
        key={index}
        clip={clip}
        film={film}
        stage={stage}
        run={run}
        onBegin={() => chimes.current?.ring(1)}
        onTime={timeUp}
        onBroken={onBroken}
      />

      <section className="hero-count">
        {over ? (
          <p className="tally">
            <span>You counted</span>
            <b>{text}</b>
          </p>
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
                US nurse aides can be examined on this. Two breaths out is the most they're allowed.
              </p>
            )}
          </>
        )}
      </section>
      {!film && (
        <p className="stand-in">
          {broken
            ? "The film didn't load, so this is a drawing with the same breaths."
            : 'This one is a drawing, not a filmed person.'}
        </p>
      )}
    </div>
  );
}

interface WatchProps {
  clip: Clip;
  film: Clip['film'];
  stage: Stage;
  run: number;
  /** The clip has really started. */
  onBegin: () => void;
  onTime: () => void;
  onBroken: () => void;
}

function Watch({ clip, film, stage, run, onBegin, onTime, onBroken }: WatchProps) {
  const { seconds, tops } = clip;
  const video = useRef<HTMLVideoElement>(null);
  const [still, setStill] = useState(false);
  useEffect(() => setStill(lessMotion()), []);

  const running = stage === 'counting' || stage === 'replay';
  const at = useSeconds(running && run, seconds, () => stage === 'counting' && onTime(), {
    read: film && (() => (video.current?.ended ? seconds : (video.current?.currentTime ?? 0))),
  });
  const filled = useSeconds(stage === 'result', FILL, () => {}, { still }) / FILL;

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
      {film ? (
        <Film film={film} video={video} run={run} still={still} hidden={result} onBroken={onBroken} />
      ) : (
        <Drawing clip={clip} at={waiting ? null : at} still={still} hidden={result} />
      )}
      {result && (
        <>
          <p className="dial-number">{tops.filter((top) => top <= shown).length}</p>
          <p>breaths in {seconds} seconds</p>
        </>
      )}
    </Dial>
  );
}
