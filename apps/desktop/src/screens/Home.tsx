import { compare, type Kept, type Kind, VERDICT } from '@within-two/core';
import { Dial } from '@within-two/ui';
import { useEffect, useState } from 'react';
import { Frame } from './Frame.tsx';
import { TryDemo } from './TryDemo.tsx';

interface Props {
  kept: Kept[];
  demo: boolean;
  /** What went wrong while loading Presage's library. No session can start without it. */
  problem: string | null;
  windows: boolean;
  onBegin: (kind: Kind) => void;
  onDemo: () => void;
  /** Only there when there is something to go back to. */
  onLeaveDemo?: () => void;
  onSettings: () => void;
  onOpenFeatures: () => void;
}

const DAY = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });

export function Home(props: Props) {
  const { kept, demo, problem, windows, onBegin, onDemo, onLeaveDemo, onSettings, onOpenFeatures } = props;
  return (
    <Frame
      demo={demo}
      actions={
        <>
          {onLeaveDemo && (
            <button type="button" className="link" onClick={onLeaveDemo}>
              Leave the demo
            </button>
          )}
          <button type="button" className="link" onClick={onSettings}>
            Settings
          </button>
        </>
      }
    >
      <main className="stage">
        {problem ? (
          <CantStart windows={windows} onOpenFeatures={onOpenFeatures} onDemo={onDemo} />
        ) : (
          <section>
            <h1>Count someone's breathing</h1>
            <p className="lead">
              Count for a full minute while a camera counts too. An exam for nurse aides allows two breaths
              either way.
            </p>
            <p className="buttons">
              <button type="button" className="button" onClick={() => onBegin('someone')}>
                Count someone
              </button>
              <button type="button" className="button button-plain" onClick={() => onBegin('yourself')}>
                On your own
              </button>
            </p>
            <p className="small">
              {demo ? (
                'The demo needs no webcam and no key. A drawn person breathes for you. “On your own” plays a real SmartSpectra recording.'
              ) : (
                <>
                  You need a webcam, five minutes, and someone who says yes. Not today?{' '}
                  <TryDemo onDemo={onDemo} />.
                </>
              )}
            </p>
          </section>
        )}
        <WallClock />
        <section>
          {problem ? (
            <p className="detail">{problem}</p>
          ) : (
            kept.length > 0 && <Counts kept={kept.slice(-4).reverse()} />
          )}
        </section>
      </main>
    </Frame>
  );
}

function CantStart({
  windows,
  onOpenFeatures,
  onDemo,
}: Pick<Props, 'windows' | 'onOpenFeatures' | 'onDemo'>) {
  return (
    <section role="alert">
      <h1>The camera software can't start</h1>
      {windows ? (
        <>
          <p className="lead">
            Is this a Windows N edition? Those leave out a part it needs. Add the Media Feature Pack in
            Optional features, restart the computer, then open this app again.
          </p>
          <p className="buttons">
            <button type="button" className="button" onClick={onOpenFeatures}>
              Open Optional features
            </button>
          </p>
        </>
      ) : (
        <p className="lead">Presage doesn't make it for every computer.</p>
      )}
      <p className="small">
        You don't need it to look around. <TryDemo onDemo={onDemo} />.
      </p>
    </section>
  );
}

/** The watch, telling the real time. */
export function WallClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 125);
    return () => clearInterval(timer);
  }, []);
  const seconds = now.getSeconds() + now.getMilliseconds() / 1000;
  const minutes = now.getMinutes() + seconds / 60;
  const label = `The time is ${now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`;
  return (
    <Dial
      label={label}
      at={seconds}
      time={{ hour: (now.getHours() + minutes / 60) / 12, minute: minutes / 60 }}
    />
  );
}

/** Kept counts: the day and the numbers. */
export function Counts({ kept }: { kept: Kept[] }) {
  return (
    <div className="counts">
      <h2>Your counts</h2>
      <ul>
        {kept.map((entry, i) => (
          <li key={i}>
            <h3>
              {DAY.format(new Date(entry.day))}
              {entry.kind === 'yourself' && ', on your own'}
              {entry.demo && ', demo'}
            </h3>
            {entry.minutes.map(({ yours, camera }, which) => (
              <p key={which}>
                {entry.kind === 'yourself' ? 'You' : which === 0 ? 'Not told when: you' : 'Told first: you'}{' '}
                {yours ?? 'lost count'}, camera {camera ?? 'unsure'}
                {yours !== null && (
                  <>
                    <br />
                    <b>{VERDICT[verdict(yours, camera)]}</b>
                  </>
                )}
              </p>
            ))}
          </li>
        ))}
      </ul>
    </div>
  );
}

const verdict = (yours: number, camera: number | null) =>
  compare(yours, {
    breaths: Array.from({ length: camera ?? 0 }, () => 0),
    rate: null,
    unclear: camera === null ? 'unsure' : null,
  }).verdict;
