import { cameraCount, chestLine, heard, MINUTE, SURE, type Unclear } from '@within-two/core';
import type { Recording } from '@within-two/core/recording';
import { Dial, lessMotion, useSeconds } from '@within-two/ui';
import { useEffect, useId, useMemo, useState } from 'react';

/** Seconds the hand takes to go round once. */
const LAP = 10;
/** The second each recording begins at until somebody moves the slider: one that gets an answer, one that doesn't. */
const FROM = [5, 20];

const NO_ANSWER: Record<Unclear, string> = {
  dropped: 'The signal dropped out, so this minute gets no answer.',
  unsure: "Presage wasn't sure for long enough, so this minute gets no answer.",
  disagree: "The marks and Presage's rate don't agree, so this minute gets no answer.",
};

/** A minute of a real SmartSpectra session, counted in the browser by the app's own code. */
export function Recorded() {
  const [loaded, setLoaded] = useState<Recording[]>();
  useEffect(() => {
    // Fetched for this page alone, because they're bigger than all the words on it.
    void import('@within-two/core/recording').then(({ recordings }) => setLoaded(recordings()));
  }, []);
  if (loaded) return <Minute recordings={loaded} />;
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

interface Props {
  recordings: Recording[];
  which?: number;
  from?: number;
}

export function Minute({ recordings, which: one = 0, from: first = FROM[one] ?? 0 }: Props) {
  const [which, setWhich] = useState(one);
  const [from, setFrom] = useState(first);
  /** Counts the times it has been played. Zero shows the whole minute. */
  const [run, setRun] = useState(0);
  const id = useId();
  const at = (useSeconds(run, LAP, () => setRun(0)) * MINUTE) / LAP;
  const shownTo = run ? at : MINUTE;

  const { signal, starts } = recordings[which] as Recording;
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
            <dd>{unclear ? `${breaths.length}, not used` : marks.length}</dd>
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
            ? NO_ANSWER[unclear]
            : "The marks and Presage's rate agree, so this minute gets an answer."}
        </p>
        <button
          type="button"
          className="button button-plain"
          onClick={() => setRun(lessMotion() ? 0 : run + 1)}
        >
          Play it, six times as fast
        </button>
        <fieldset>
          <legend>Whose session?</legend>
          {recordings.map(({ name }, i) => (
            <label key={name}>
              <input
                type="radio"
                name={id}
                checked={i === which}
                onChange={() => {
                  setRun(0);
                  setWhich(i);
                  setFrom(FROM[i] ?? 0);
                }}
              />
              {name}
            </label>
          ))}
        </fieldset>
        <label htmlFor={`${id}-from`}>Begin at second {from} of the recording</label>
        <input
          id={`${id}-from`}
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
