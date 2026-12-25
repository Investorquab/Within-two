import { isWholeCount, MINUTE } from '@within-two/core';
import type { Recording } from '@within-two/core/recording';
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
import { type RefObject, useEffect, useRef, useState } from 'react';
import { CLIPS, type Clip, madeUp, type Round } from './clips.ts';
import { Drawing } from './Drawing.tsx';
import { LINKS } from './links.ts';
import { realRound } from './real.ts';
import { inARow, verdict } from './verdict.ts';

type Stage = 'ready' | 'counting' | 'asking' | 'result' | 'replay';

/** Seconds the marks take to go round once at the result. */
const FILL = 2.2;
/** A whole minute is a long time to watch again, so that one plays faster. */
const pace = (clip: Clip): number => (clip.seconds < MINUTE ? 1 : 2);

/** Count the person in the watch, then see every breath marked. */
export function Challenge() {
  const [index, setIndex] = useState(0);
  const clip = CLIPS[index] ?? CLIPS[0];
  const next = CLIPS[index + 1];
  const [round, setRound] = useState(() => madeUp(clip));
  /** Real people's sessions, once they've been fetched. */
  const [recordings, setRecordings] = useState<Recording[]>();
  const [stage, setStage] = useState<Stage>('ready');
  const [text, setText] = useState('');
  const [asked, setAsked] = useState(false);
  /** The second each time they pressed for one more. */
  const [presses, setPresses] = useState<number[]>([]);
  const second = useRef(0);
  /** The last mark is in. Until then the words don't say how it went. */
  const [landed, setLanded] = useState(false);
  /** Breaths that have gone by while they watch it back. */
  const [soFar, setSoFar] = useState(0);
  /** Counts the times the clip has been started. */
  const [run, setRun] = useState(0);
  const hero = useRef<HTMLDivElement>(null);
  const chimes = useRef<Chimes | null>(null);
  /** Rounds in a row that were right. */
  const [streak, setStreak] = useState(0);

  useEffect(() => () => chimes.current?.close(), []);
  useCounting(stage === 'counting', () => type(stepped(text, 1)));
  const playing = index > 0 || run > 0;
  useEffect(() => {
    // Only for somebody who plays, because they're bigger than all the rest of the page. If they don't come
    // through, the last round is made up like the others.
    if (!playing) return;
    import('@within-two/core/recording').then(
      ({ recordings }) => setRecordings(recordings()),
      () => {},
    );
  }, [playing]);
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
  const breathing = (clip: Clip) =>
    recordings && clip.seconds === MINUTE ? realRound(recordings, round) : madeUp(clip);
  const type = (to: string) => {
    const more = Number(to) - Number(text);
    if (stage === 'counting')
      setPresses(more === 1 ? [...presses, second.current] : more === -1 ? presses.slice(0, -1) : []);
    setText(to);
  };
  const start = () => {
    chimes.current ??= makeChimes();
    chimes.current.wake();
    // The first time it's the one that has been waiting for them, unless a real one has come in since.
    if (run || !round.real) setRound(breathing(clip));
    setText('');
    setPresses([]);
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
  const goOn = (next: Clip) => {
    setIndex(index + 1);
    setRound(breathing(next));
    setRun(0);
    setText('');
    setPresses([]);
    setAsked(false);
    go('ready');
  };

  const breaths = round.marks.length;
  const { good: right, title, text: said } = verdict(Number(text), breaths, clip.seconds);
  const over = stage === 'result' || stage === 'replay';
  // Somebody who counted in their head, or put the number right afterwards, has no dots to look at.
  const dots = presses.length === Number(text) ? presses : [];
  // After a miss, seeing it comes before the next one.
  const [first, then] = right ? ['button button-plain', 'button'] : ['button', 'button button-plain'];
  const watchItBack = (
    <button type="button" key="back" className={first} onClick={replay}>
      Watch it back{pace(clip) > 1 && ', twice as fast'}
    </button>
  );
  const onward = next ? (
    <button type="button" key="next" className={then} onClick={() => goOn(next)}>
      {clip.next}
    </button>
  ) : (
    <a key="next" className={then} href="#app">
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
            : clip.seconds < MINUTE
              ? 'Count my breathing'
              : 'Count the whole minute'}
        </h1>
        {stage === 'ready' && (
          <>
            <p className="lead">
              {round.real
                ? "A full minute, so up to two out is fine. This breathing is real: Presage's SmartSpectra SDK measured it through somebody's webcam."
                : clip.intro}
            </p>
            <button type="button" className="button" onClick={start}>
              Start the clock
            </button>
            {index === 0 && <p className="small">No camera, nothing to install.</p>}
          </>
        )}
        {(stage === 'counting' || stage === 'asking') && (
          <>
            {/* Both keep their place. If anything moved when the time is up, a thumb that is still tapping + would hit something else. */}
            <div className="lead either">
              <p data-shown={stage === 'counting'}>
                Count in your head, or press + on every breath.
                <span className="keys"> The space bar works too.</span>
              </p>
              <p data-shown={stage === 'asking'}>Time. What did you get?</p>
            </div>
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
            <p className="buttons">{right ? [onward, watchItBack] : [watchItBack, onward]}</p>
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
        round={round}
        stage={stage}
        run={run}
        yours={Number(text)}
        presses={dots}
        second={second}
        onBegin={() => chimes.current?.ring(1)}
        onTime={timeUp}
        onLanded={() => setLanded(true)}
        onBreath={setSoFar}
      />

      <section className="hero-count">
        {over ? (
          <div className="rule" data-shown={landed}>
            {stage === 'replay' && (
              <dl className="so-far">
                <dt>Breaths so far</dt>
                <dd>{soFar}</dd>
              </dl>
            )}
            {dots.length > 0 && (
              <p>
                The red dots are your presses.
                {dots.length < breaths && ' A mark without one is a breath you missed.'}
                {dots.length > breaths && ' One without a mark is one too many.'}
              </p>
            )}
            {round.real && (
              <p>
                The red line is the chest movement Presage measured in{' '}
                <a href="/judges#signal">a session somebody published</a>. Its own rate was{' '}
                {round.real.rate.toFixed(1)} a minute, which fits the marks. When it doesn't, the app gives no
                answer.
              </p>
            )}
            {!next && stage === 'result' && (
              <p>
                {round.real ? 'A recording' : 'A drawing'} breathes the same whatever you tell it. People
                don't: in <a href={LINKS.study}>one study</a>, those who'd been told breathed about two
                breaths a minute slower.
              </p>
            )}
          </div>
        ) : (
          <>
            <CountBox
              label="How many did you count?"
              value={text}
              onChange={type}
              onEnter={stage === 'asking' ? check : undefined}
              problem={asked && !good ? 'A whole number from 1 to 60.' : undefined}
            />
            <div className="either">
              <p className="rule" data-shown={stage !== 'asking'}>
                Nurse aides in Northern California can be tested on this. Two breaths out is the most they're
                allowed.
              </p>
              <button type="button" className="button" data-shown={stage === 'asking'} onClick={check}>
                Check my count
              </button>
            </div>
          </>
        )}
      </section>
      <p className="stand-in">
        {round.real
          ? 'The person is a drawing. The breathing is real.'
          : 'This one is a drawing, not a filmed person.'}
      </p>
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
  round: Round;
  stage: Stage;
  run: number;
  yours: number;
  presses: number[];
  /** Always holds the second the clock is at. */
  second: RefObject<number>;
  /** The clip has really started. */
  onBegin: () => void;
  onTime: () => void;
  /** Every breath has its mark. */
  onLanded: () => void;
  /** Another breath has gone by. */
  onBreath: (soFar: number) => void;
}

function Watch(props: WatchProps) {
  const { clip, round, stage, run, yours, presses, second, onBegin, onTime, onLanded, onBreath } = props;
  const { seconds } = clip;
  const { marks, chest, jumper, real } = round;
  const [still, setStill] = useState(false);
  useEffect(() => setStill(lessMotion()), []);

  const running = stage === 'counting' || stage === 'replay';
  const faster = stage === 'replay' ? pace(clip) : 1;
  const gone = useSeconds(running && run, seconds / faster, () => stage === 'counting' && onTime());
  const at = Math.min(seconds, gone * faster);
  second.current = at;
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
  const over = result || stage === 'replay';
  const shown = result ? filled * seconds : at;
  const soFar = marks.filter((mark) => mark <= shown).length;
  useEffect(() => onBreath(soFar), [soFar, onBreath]);
  return (
    <Dial
      label={
        result
          ? `${marks.length} breaths in ${seconds} seconds`
          : waiting
            ? 'A person breathing, seen from the chin down'
            : `Second ${Math.floor(at)} of ${seconds}`
      }
      at={result ? undefined : waiting ? 0 : at % 60}
      until={seconds < MINUTE ? seconds : undefined}
      marks={over ? marks : undefined}
      presses={over ? presses : undefined}
      wave={over ? real?.wave : undefined}
      shownTo={shown}
      flash={begun && at < 0.3}
    >
      <Drawing
        jumper={jumper}
        chest={chest}
        at={waiting ? null : at}
        seconds={seconds}
        still={still}
        hidden={result}
      />
      {result && (
        <>
          <Tally yours={yours} name="Breaths" count={soFar} />
          <p>in {seconds} seconds</p>
        </>
      )}
    </Dial>
  );
}
