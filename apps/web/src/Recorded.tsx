import { cameraCount, chestLine, heard, MINUTE, type Signal, SURE } from '@within-two/core';
import { Dial, lessMotion, useSeconds } from '@within-two/ui';
import { useEffect, useId, useMemo, useState } from 'react';

/** Seconds the hand takes to go round once. */
const LAP = 10;
/** The second it begins at until somebody moves the slider. */
const FROM = 5;

/** A minute of a real SmartSpectra recording, counted in the browser by the app's own code. */
export function Recorded() {
  const [loaded, setLoaded] = useState<{ signal: Signal; starts: number }>();
  useEffect(() => {
    // Fetched for this page alone, because it's bigger than all the words on it.
    void import('@within-two/core/recording').then(({ recording, STARTS }) =>
      setLoaded({ signal: recording(), starts: STARTS }),
    );
  }, []);
  if (loaded) return <Minute {...loaded} />;
  return (
    <div className="recorded">
      <img
        src="/pictures/recording.webp"
        width="680"
        height="680"
        alt="A watch face. A red line goes round it with the movement of the chest, and each of its 18 waves has a mark on the rim."
      />
      <div />
    </div>
  );
}

export function Minute({
  signal,
  starts,
  from: first = FROM,
}: {
  signal: Signal;
  starts: number;
  from?: number;
}) {
  const [from, setFrom] = useState(first);
  /** Counts the times it has been played. Zero shows the whole minute. */
  const [run, setRun] = useState(0);
  const slider = useId();
  const at = (useSeconds(run, LAP, () => setRun(0)) * MINUTE) / LAP;
  const shownTo = run ? at : MINUTE;

  const start = (signal.trace[0]?.[0] ?? 0) + from;
  const { breaths, rate, unclear } = useMemo(() => cameraCount(signal, start), [signal, start]);
  const wave = useMemo(() => chestLine(signal.trace, start, start + MINUTE), [signal, start]);
  const readings = heard(signal, start);
  const sure = readings.filter(([, , confidence]) => confidence >= SURE);
  const marks = unclear ? [] : breaths.filter((mark) => mark <= shownTo);

  return (
    <div className="recorded">
      <Dial
        label={unclear ? 'One minute. Nothing is marked' : `One minute with ${marks.length} breaths marked`}
        at={run ? at : undefined}
        marks={marks}
        wave={wave}
        shownTo={shownTo}
      >
        <p className={unclear ? 'recorded-none' : 'dial-number'}>{unclear ? 'No answer' : marks.length}</p>
      </Dial>
      <div>
        <dl>
          <div>
            <dt>Breaths marked by the app</dt>
            <dd>{unclear ? 'none' : marks.length}</dd>
          </div>
          <div>
            <dt>Presage's own rate, a minute</dt>
            <dd>{rate?.toFixed(1)}</dd>
          </div>
          <div>
            <dt>Its readings with a confidence of {SURE} or more</dt>
            <dd>
              {sure.length} of {readings.length}
            </dd>
          </div>
        </dl>
        <p>
          {unclear
            ? "Presage wasn't sure for long enough. Four in five readings are needed, so this minute gets no answer."
            : "The marks and Presage's rate agree, so your count of this minute would get an answer."}
        </p>
        <button
          type="button"
          className="button button-plain"
          onClick={() => setRun(lessMotion() ? 0 : run + 1)}
        >
          Play it, six times as fast
        </button>
        <label htmlFor={slider}>Begin at second {from} of the recording</label>
        <input
          id={slider}
          type="range"
          min={0}
          max={starts - 1}
          value={from}
          onChange={(event) => {
            setRun(0);
            setFrom(Number(event.target.value));
          }}
        />
      </div>
    </div>
  );
}
