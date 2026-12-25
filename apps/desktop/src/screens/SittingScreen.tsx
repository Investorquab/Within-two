import { type Action, elapsed, isOpen, isWholeCount } from '@within-two/core';
import { CountBox, Dial, wholeNumber } from '@within-two/ui';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import type { Place } from '../main/shared.ts';
import { AllTerms } from './AllTerms.tsx';
import { Frame } from './Frame.tsx';
import { WallClock } from './Home.tsx';
import { Replay } from './Replay.tsx';
import { Result } from './Result.tsx';
import type { View } from './sitting.ts';
import { WebPage } from './WebPage.tsx';
import { ADVICE, type Demo, HELP } from './words.ts';

export interface SittingProps {
  view: View;
  demo: Demo | null;
  /** How many times faster than real time the minutes ran. 1 unless this is a demo. */
  speed: number;
  act: (action: Action) => void;
  onStart: () => void;
  /** Only the demo has minutes that can be skipped. */
  onSkip: () => void;
  onRetry: () => void;
  onHome: () => void;
  onChangeKey: () => void;
  onOpen: (place: Place) => void;
  onKeep: () => void;
  onDontKeep: () => void;
  onAgain: () => void;
  /** What came of "Keep the numbers?", once they've answered. */
  kept: 'yes' | 'no' | 'failed' | null;
}

/** Everything from "do you agree" to "keep the numbers?". */
export function SittingScreen(props: SittingProps) {
  const { view, demo, act, onHome } = props;
  const { session } = view;
  const [revealed, setRevealed] = useState(false);
  // The camera stays on for some seconds after the last minute, until its last breath is in.
  const measuring = ['check', 'minute', 'count', 'tell'].includes(session.step) || !!view.picture;

  // With two people, the quiet screen comes before the first minute, also without a clear picture.
  const first = session.kind === 'someone' && session.step === 'check';
  const [anyway, setAnyway] = useState(false);
  const quiet = first && (view.ready === 'clear' || (anyway && view.ready === 'anyway'));
  const onStart = () => (first && !quiet ? setAnyway(true) : props.onStart());
  useEffect(() => {
    if (view.ready === 'no') setAnyway(false);
  }, [view.ready]);

  useKeys({ ...props, onStart }, revealed);

  const stop = (
    <button
      type="button"
      className="button button-plain button-small"
      onClick={() => act({ do: 'stop', by: 'person' })}
    >
      Stop
    </button>
  );
  const finish = (
    <button type="button" className="button button-plain button-small" onClick={() => act({ do: 'finish' })}>
      Finish
    </button>
  );
  const over = !isOpen(session.step);
  return (
    <Frame
      demo={demo}
      onHome={over ? onHome : undefined}
      actions={
        <>
          {measuring && (
            <span className="measuring" data-on={!!view.picture}>
              {view.picture ? 'Measuring' : 'Camera off'}
            </span>
          )}
          {measuring ? stop : (session.step === 'result' || session.step === 'replay') && finish}
        </>
      }
    >
      {session.step === 'result' ? (
        <Result
          view={view}
          revealed={revealed}
          onRevealed={() => setRevealed(true)}
          onReplay={() => act({ do: 'replay' })}
        />
      ) : session.step === 'replay' ? (
        <Replay view={view} demo={demo} speed={props.speed} onBack={() => act({ do: 'back' })} />
      ) : (
        <Step {...props} onStart={onStart} quiet={quiet} />
      )}
    </Frame>
  );
}

function Step(props: SittingProps & { quiet: boolean }) {
  const { view, act, onHome, onKeep, onDontKeep, kept, quiet } = props;
  const { session } = view;
  const second = session.minutes.length === 2;
  const alone = session.kind === 'yourself';

  switch (session.step) {
    case 'agree':
      return <Agree alone={alone} act={act} />;
    case 'declined':
      return (
        <Closing title="That's fine">
          <p className="lead">Nothing was recorded.</p>
          <HomeButton onHome={onHome} />
          <p className="small">
            You can still practise on <WebPage />.
          </p>
        </Closing>
      );
    case 'check':
      if (quiet) return <Quietly {...props} />;
      return (
        // The other person reads this button too, so it doesn't say what it starts.
        <Waiting {...props} button={alone ? 'Start the minute' : 'Fingers in place'}>
          <h1>{view.ready === 'clear' ? 'Ready when you are' : 'Getting a clear picture'}</h1>
          <p className="lead">
            {alone ? 'Sit still, no talking.' : 'Fingers on the wrist. Sit still, no talking.'}
          </p>
        </Waiting>
      );
    case 'tell':
      return (
        <Waiting {...props} button="Start the second minute">
          <h1>Now say it</h1>
          <p className="say">“I'm going to count your breathing for one minute.”</p>
        </Waiting>
      );
    case 'minute':
      if (!alone && !second) return <Quietly {...props} />;
      return (
        <main className="stage">
          <section>
            <h1>{alone ? 'Count in your head' : 'Count again'}</h1>
            <p className="lead">Keep still until the chimes.</p>
          </section>
          <Clock view={view} />
          <Beside {...props} />
        </main>
      );
    case 'count':
      return <YourNumber key={session.minutes.length} {...props} />;
    case 'finish':
      if (kept === 'yes' || kept === 'no') return <Again {...props} />;
      return (
        <Closing title="Keep the numbers?">
          <p className="lead">
            The video is gone. The numbers can stay on this computer{alone ? '' : ', if you both want that'}:
            the day, your count, the camera's, and that you were {alone ? 'on your own' : 'two'}. No name.
          </p>
          <p className="buttons">
            <button type="button" className="button" onClick={onDontKeep}>
              Don't keep
            </button>
            <button type="button" className="button" onClick={onKeep}>
              Keep
            </button>
          </p>
          {kept === 'failed' && (
            <p className="lead" role="alert">
              That didn't work, so nothing was kept. The disk may be full.
            </p>
          )}
        </Closing>
      );
    case 'stopped':
      return (
        <Closing title="Stopped">
          {session.stoppedBy === 'waiting' && (
            <p className="lead">Nobody touched anything for five minutes.</p>
          )}
          <p className="lead">
            The video is gone and nothing is kept.
            {!props.demo &&
              ' Numbers already sent stay with Presage unless you ask them to delete them, at support@presagetech.com.'}
          </p>
          <HomeButton onHome={onHome} />
        </Closing>
      );
    default:
      return null;
  }
}

function Again({ view, kept, onAgain, onHome }: SittingProps) {
  const alone = view.session.kind === 'yourself';
  return (
    <Closing title="Another go?">
      <p className="lead">
        {kept === 'yes' ? 'The numbers are on this computer.' : 'Nothing was kept.'}
        {!alone && ' It works best with somebody new. This person knows now what the first minute is for.'}
      </p>
      <p className="buttons">
        <button type="button" className="button" onClick={onAgain}>
          {alone ? 'Count again' : 'Count someone else'}
        </button>
        <button type="button" className="button button-plain" onClick={onHome}>
          Home
        </button>
      </p>
    </Closing>
  );
}

/** Written to the person on camera, who didn't choose this app. */
function Agree({ alone, act }: { alone: boolean; act: SittingProps['act'] }) {
  const [reading, setReading] = useState(false);
  // The space bar starts minutes elsewhere. Here it does nothing, so nobody agrees by accident.
  const noSpace = (event: React.KeyboardEvent) => {
    if (event.key === ' ') event.preventDefault();
  };
  if (reading) return <TermsFromCard onBack={() => setReading(false)} />;
  return (
    <main className="page page-agree">
      <section>
        <h1>You'll be on camera for about {alone ? 'two' : 'four'} minutes</h1>
      </section>
      {/* biome-ignore lint/a11y/noStaticElementInteractions: it only takes the space bar away from the buttons inside */}
      <section className="agree" onKeyDown={noSpace} onKeyUp={noSpace}>
        {!alone && (
          <p>
            The person next to you is practising. They'll hold your wrist and count your breathing twice: once
            without saying when, and once after telling you.
          </p>
        )}
        <p>
          {alone
            ? 'The camera measures your breathing and films you, so you can watch the minute back.'
            : 'The camera measures your breathing the whole time and films you, so you can both watch it back.'}{' '}
          The video is never saved or sent, and it's gone when you finish or stop.
        </p>
        <p>
          The measurements go to Presage in the US, the company behind the camera software. It keeps them
          while the account used here is open and up to 60 days longer. Once they no longer point to you, it
          may keep them for good. You can ask it to delete them. Anthropic's AI summarises them for Presage,
          which can't be turned off.{' '}
          <button type="button" className="link link-inline" onClick={() => setReading(true)}>
            All of it in detail
          </button>
        </p>
        <p>
          Stop whenever you like: press Esc{alone ? '' : ', or just say so'}. This is practice, not medical
          advice.
        </p>
        <p className="buttons buttons-equal">
          <button type="button" className="button" onClick={() => act({ do: 'agree' })}>
            I'm 18 or over and I agree
          </button>
          <button type="button" className="button" onClick={() => act({ do: 'decline' })}>
            No thanks
          </button>
        </p>
      </section>
    </main>
  );
}

function TermsFromCard({ onBack }: { onBack: () => void }) {
  useEffect(() => {
    // On the card, Esc means no. Here it only goes back to the card.
    const press = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.stopImmediatePropagation();
      onBack();
    };
    window.addEventListener('keydown', press, true);
    return () => window.removeEventListener('keydown', press, true);
  }, [onBack]);
  return (
    <AllTerms>
      <p className="buttons">
        <button type="button" className="button" onClick={onBack}>
          Back to the card
        </button>
      </p>
    </AllTerms>
  );
}

/**
 * Two people, from the moment the picture is clear until the first chimes. The one on camera faces the
 * screen, so it has to look the same before and after the minute begins: no picture that goes away, no
 * new words, and a hand that just carries on. Only the button shows that it was pressed.
 */
function Quietly(props: SittingProps) {
  const { view, onStart } = props;
  const began = view.session.step === 'minute';
  return (
    <main className="stage">
      <section>
        <h1>Fingers on the wrist</h1>
        <p className="lead">
          {view.session.left
            ? 'They left the picture, so once more: sit still, no talking, until the chimes.'
            : 'Sit still, no talking, until the chimes.'}
        </p>
        <p className="buttons">
          <button
            type="button"
            className={began ? 'button button-plain' : 'button'}
            aria-pressed={began}
            onClick={began ? undefined : onStart}
          >
            Fingers in place
          </button>
        </p>
        <p className="small">The space bar works too.</p>
      </section>
      {began ? (
        <Clock view={view} at={handAt(view)} />
      ) : (
        <Dial label="The picture is clear" at={handAt(view)} />
      )}
      <Beside {...props} />
    </main>
  );
}

/** Seconds before a minute of the demo can be skipped. Its beginning looks the way it does with a camera. */
const LOOK = 5;

/**
 * Whoever is counted sits next to the learner, not on the screen. The demo has nobody there, so the drawn
 * person takes that place, beside the watch. The watch itself stays as it is with somebody real.
 */
function Beside({ view, demo, onSkip }: SittingProps) {
  // It would tremble while the clock races to the end.
  if (!demo || !view.picture || view.skipped) return <section />;
  const minute = view.session.step === 'minute' ? view.session.minutes.at(-1) : undefined;
  return (
    <section className="beside">
      <Picture stream={view.picture} />
      <p>
        In this demo, this is who you count.
        {demo === 'recorded' && ' The chest moves as somebody really breathed.'}
      </p>
      <button
        type="button"
        className="link"
        data-shown={!!minute && elapsed(minute, view.now) >= LOOK}
        onClick={onSkip}
      >
        Skip to the end
      </button>
    </section>
  );
}

/** The second hand while they settle. It goes round and round. */
const handAt = ({ now, waitingSince }: View): number => (now - waitingSince) % 60;

const LINE: Record<Demo | 'live', string> = {
  live: 'The red line is your breathing, live.',
  recorded: "The red line is somebody's real breathing, as Presage's SDK measured it.",
  'made up': 'The red line is made up, like the person.',
};

/** Before a minute: the live picture, one piece of advice at a time, and the button when it's ready. */
function Waiting({
  view,
  button,
  children,
  onStart,
  onRetry,
  onChangeKey,
  onOpen,
  demo,
}: SittingProps & { button: string; children: ReactNode }) {
  const { session, picture, framing, trouble, ready, waitingSince, now, live } = view;
  const waited = now - waitingSince;
  const help = trouble && HELP[trouble.what];
  const alone = session.kind === 'yourself';
  return (
    <main className="stage">
      <section>
        {help ? (
          <div className="trouble" role="alert">
            <h1>{help.title}</h1>
            <p className="lead">{help.text}</p>
            <p className="buttons">
              {help.key && (
                <button type="button" className="button" onClick={onChangeKey}>
                  Change the key
                </button>
              )}
              <button type="button" className={help.key ? 'button button-plain' : 'button'} onClick={onRetry}>
                Try again
              </button>
              {help.open && (
                <button
                  type="button"
                  className="button button-plain"
                  onClick={() => help.open && onOpen(help.open.place)}
                >
                  {help.open.label}
                </button>
              )}
            </p>
            {trouble.detail && <p className="detail">{trouble.detail}</p>}
          </div>
        ) : (
          <>
            {children}
            <p className="buttons">
              <button type="button" className="button" disabled={ready === 'no'} onClick={onStart}>
                {ready === 'anyway' ? 'Carry on anyway' : button}
              </button>
            </p>
            <p className="small" data-shown={ready !== 'no'}>
              The space bar works too.
            </p>
          </>
        )}
      </section>
      <Dial
        label={
          help ? 'The camera is off' : ready === 'clear' ? 'The picture is clear' : 'The camera is settling'
        }
        at={help || (ready === 'clear' && !alone) ? 0 : handAt(view)}
        wave={alone && !help ? live : undefined}
        shownTo={waited}
      >
        {picture ? (
          <Picture stream={picture} inWatch />
        ) : (
          <p className="dial-words">{help ? '' : 'Turning the camera on'}</p>
        )}
      </Dial>
      <section className="advice" aria-live="polite">
        {!help && session.left && (
          <p>
            {alone
              ? "You left the picture. Try again when you're back in it."
              : "They left the picture. Try again when they're back in it."}
          </p>
        )}
        {!help &&
          (ready === 'clear' ? (
            <p>The picture is clear.</p>
          ) : (
            <>
              <p>
                {framing !== 'ok'
                  ? ADVICE[framing]
                  : ready === 'anyway'
                    ? 'Still not clear. A light in front and a plain, light top usually help.'
                    : `Good. Hold still while it settles${demo ? '' : ', about 45 seconds'}.`}
              </p>
              {ready === 'anyway' && <p>You can carry on, but you may not get an answer.</p>}
            </>
          ))}
        {alone && !help && live.length > 0 && (
          <p>{LINE[demo ?? 'live']} It goes away when the minute starts.</p>
        )}
      </section>
    </main>
  );
}

function Picture({ stream, inWatch }: { stream: MediaStream; inWatch?: boolean }) {
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (video.current) video.current.srcObject = stream;
  }, [stream]);
  const look = inWatch ? 'dial-picture mirrored' : 'mirrored';
  return <video ref={video} className={look} autoPlay muted playsInline />;
}

/** The minute itself. No picture and no signal, because watching your own breathing changes it. */
function Clock({ view, at }: { view: View; at?: number }) {
  const minute = view.session.minutes.at(-1);
  const gone = minute ? elapsed(minute, view.now) : 0;
  return <Dial label={`Measuring. ${Math.ceil((60 - gone) / 10) * 10} seconds left`} at={at ?? gone} />;
}

function YourNumber({ view, act }: SittingProps) {
  const { session } = view;
  const [text, setText] = useState('');
  const [asked, setAsked] = useState(false);
  const last = session.minutes.length === (session.kind === 'someone' ? 2 : 1);
  const good = isWholeCount(wholeNumber(text));
  const minute = session.minutes.at(-1);
  const next = () => (good ? act({ do: 'type', number: Number(text) }) : setAsked(true));
  return (
    <main className="stage">
      <section>
        <h1>What did you get?</h1>
      </section>
      <Dial label="The minute is over" at={0} flash={!!minute && view.now - minute.start < 60.6}>
        <p className="dial-words">Minute over</p>
      </Dial>
      <section>
        <CountBox
          label="Your count"
          value={text}
          onChange={setText}
          onEnter={next}
          autoFocus
          problem={asked && !good ? 'A whole number from 1 to 60.' : undefined}
        />
        <p className="buttons">
          <button type="button" className="button" onClick={next}>
            {last ? 'See how you did' : 'Next'}
          </button>
          <button type="button" className="link" onClick={() => act({ do: 'lost count' })}>
            I lost count
          </button>
        </p>
        {view.skipped && <p className="small">You skipped the end, so any number will do.</p>}
      </section>
    </main>
  );
}

function Closing({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="stage">
      <section>
        <h1>{title}</h1>
        {children}
      </section>
      <WallClock />
      <section />
    </main>
  );
}

const HomeButton = ({ onHome }: { onHome: () => void }) => (
  <p className="buttons">
    <button type="button" className="button" onClick={onHome}>
      Home
    </button>
  </p>
);

/** Space starts a minute. Esc stops everything while the camera is on, and is the way out after that. */
function useKeys({ view, act, onStart }: SittingProps, revealed: boolean) {
  const latest = useRef({ view, act, onStart, revealed });
  latest.current = { view, act, onStart, revealed };
  useEffect(() => {
    const press = (event: KeyboardEvent) => {
      const { view, act, onStart, revealed } = latest.current;
      const { step } = view.session;
      if (event.key === 'Escape') {
        if (step === 'agree') act({ do: 'decline' });
        else if (step === 'replay') act({ do: 'back' });
        else if (step !== 'result' || view.picture) act({ do: 'stop', by: 'person' });
        // Not while the marks are still landing: it would throw away what they waited for.
        else if (revealed) act({ do: 'finish' });
      }
      const waiting = step === 'check' || step === 'tell';
      if (
        event.key === ' ' &&
        !event.repeat &&
        waiting &&
        view.ready !== 'no' &&
        !(event.target instanceof HTMLButtonElement)
      ) {
        event.preventDefault();
        onStart();
      }
    };
    window.addEventListener('keydown', press);
    return () => window.removeEventListener('keydown', press);
  }, []);
}
