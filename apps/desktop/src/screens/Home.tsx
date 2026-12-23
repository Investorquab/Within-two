import { grade, type Kept, type Kind, VERDICT } from '@within-two/core';
import { Dial } from '@within-two/ui';
import { useEffect, useState } from 'react';
import { Frame } from './Frame.tsx';
import { WebPage } from './WebPage.tsx';

interface Props {
  kept: Kept[];
  demo: boolean;
  /** Something is missing, so no session can start. */
  problem: string | null;
  onBegin: (kind: Kind) => void;
  onSettings: () => void;
  onOpenFeatures: () => void;
}

const DAY = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });

export function Home({ kept, demo, problem, onBegin, onSettings, onOpenFeatures }: Props) {
  return (
    <Frame
      demo={demo}
      actions={
        <button type="button" className="link" onClick={onSettings}>
          Settings
        </button>
      }
    >
      <main className="stage">
        <section>
          <h1>Count someone's breathing</h1>
          <p className="lead">
            For one minute, the way nurses do it. A camera counts too, so afterwards you both know who was
            right.
          </p>
          {problem ? (
            <div className="trouble" role="alert">
              <h2>The camera software can't start</h2>
              <p>
                Windows N editions leave out a part it needs. Add the Media Feature Pack in Optional features,
                restart the computer, then open this app again. Until then you can practise on <WebPage />.
              </p>
              <p>
                <button type="button" className="button button-plain" onClick={onOpenFeatures}>
                  Open Optional features
                </button>
              </p>
              <p className="detail">{problem}</p>
            </div>
          ) : (
            <>
              <p className="buttons">
                <button type="button" className="button" onClick={() => onBegin('someone')}>
                  Count someone
                </button>
                <button type="button" className="button button-plain" onClick={() => onBegin('yourself')}>
                  On your own
                </button>
              </p>
              <p className="small">
                You need a webcam, five minutes, and someone who says yes. No webcam? Practise on <WebPage />.
              </p>
            </>
          )}
        </section>
        <WallClock />
        <section>{kept.length > 0 && <Counts kept={kept.slice(-4).reverse()} />}</section>
      </main>
    </Frame>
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
            </h3>
            {entry.minutes.map(({ yours, camera }, which) => (
              <p key={which}>
                {entry.kind === 'yourself' ? 'You' : which === 0 ? 'Not told when: you' : 'Told first: you'}{' '}
                {yours ?? 'lost count'}, camera {camera ?? 'unsure'}
                <br />
                <b>{VERDICT[verdict(yours, camera)]}</b>
              </p>
            ))}
          </li>
        ))}
      </ul>
    </div>
  );
}

const verdict = (yours: number | null, camera: number | null) =>
  grade(yours, {
    breaths: Array.from({ length: camera ?? 0 }, () => 0),
    rate: null,
    unclear: camera === null ? 'unsure' : null,
  }).verdict;
