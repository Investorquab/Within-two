import { compare, heightAt, type Point, VERDICT, WHY_UNCLEAR } from '@within-two/core';
import { Dial, type DrawPerson, loadPerson } from '@within-two/ui';
import { type RefObject, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { DEPTH } from './recorded.ts';
import type { Take } from './recorder.ts';
import type { View } from './sitting.ts';
import type { Demo } from './words.ts';

const MEASURED: Record<Demo | 'live', string> = {
  live: 'as Presage measured it',
  recorded: 'as Presage measured it in a session somebody published',
  'made up': 'made up for this demo',
};

interface Props {
  view: View;
  demo: Demo | null;
  speed: number;
  onBack: () => void;
}

/** The minute's video inside the watch, with a mark at every breath as it goes by. */
export function Replay({ view, demo, speed, onBack }: Props) {
  const [which, setWhich] = useState(0);
  const { session, seen, waves, takes } = view;
  const minute = session.minutes[which];
  const camera = seen[which];
  const player = usePlayer(which, takes[which] ?? null, speed);
  if (!minute || !camera) return null;
  const yours = minute.yours ?? null;
  const { verdict } = compare(yours, camera);
  const { rate, unclear } = camera;
  const so = camera.breaths.filter((mark) => mark <= player.at).length;
  const names = session.minutes.length === 2 ? ['Not told when', 'Told first'] : [];

  return (
    <main className="stage">
      <section>
        <h1>Watch it back</h1>
        <p className="lead">
          The red line is the chest moving, {MEASURED[demo ?? 'live']}.{' '}
          {unclear
            ? 'This minute has no answer, so nothing is marked. Count it again yourself.'
            : 'Every breath gets one mark. See if you agree.'}
        </p>
        {names.length > 0 && (
          <fieldset className="choice" aria-label="Which minute">
            {names.map((name, i) => (
              <button type="button" key={name} aria-pressed={which === i} onClick={() => setWhich(i)}>
                {name}
              </button>
            ))}
          </fieldset>
        )}
        <p className="buttons">
          <button type="button" className="button button-plain" onClick={onBack}>
            Back to the result
          </button>
        </p>
      </section>
      <Dial
        label={`Second ${Math.floor(player.at)} of 60${unclear ? '' : `, ${so} breaths so far`}`}
        at={player.at}
        marks={unclear ? undefined : camera.breaths}
        wave={waves[which]}
        shownTo={player.at}
      >
        {takes[which] ? (
          <video
            key={which}
            ref={player.video}
            className="dial-picture mirrored"
            src={takes[which].url}
            muted
            playsInline
          />
        ) : demo ? (
          <Redrawn wave={waves[which] ?? []} at={player.at} />
        ) : (
          <p className="dial-words">No video for this minute</p>
        )}
      </Dial>
      <section>
        <div className="player">
          <button type="button" className="button" onClick={player.toggle}>
            {player.playing ? 'Pause' : player.at >= 60 ? 'Play again' : 'Play'}
          </button>
          <button type="button" className="link" aria-pressed={player.fast} onClick={player.toggleFast}>
            {player.fast ? 'In real time' : 'Twice as fast'}
          </button>
          <input
            type="range"
            min={0}
            max={60}
            step={0.1}
            value={player.at}
            aria-label="Second"
            onChange={(e) => player.seek(Number(e.target.value))}
          />
        </div>
        <dl className="numbers">
          {!unclear && (
            <div>
              <dt>Marks so far</dt>
              <dd>{so}</dd>
            </div>
          )}
          <div>
            <dt>{unclear ? 'Marks, not used' : 'Camera, whole minute'}</dt>
            <dd>{camera.breaths.length}</dd>
          </div>
          <div>
            <dt>You</dt>
            <dd>{yours ?? '–'}</dd>
          </div>
        </dl>
        <p>
          <b>{VERDICT[verdict]}</b>
        </p>
        <p className="small">
          {rate !== null &&
            `${demo === 'made up' ? "The demo's made-up rate" : "Presage's own rate"} was ${rate.toFixed(1)} a minute. `}
          {unclear
            ? WHY_UNCLEAR[unclear]
            : rate !== null && "If it didn't match the marks, there'd be no answer."}
        </p>
      </section>
    </main>
  );
}

/** The end of this minute was skipped, so there's no video. A demo's person is a drawing and can be drawn again. */
function Redrawn({ wave, at }: { wave: Point[]; at: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [draw, setDraw] = useState<DrawPerson>();
  useEffect(() => {
    void loadPerson().then((draw) => setDraw(() => draw));
  }, []);
  useEffect(() => {
    if (canvas.current) draw?.(canvas.current, DEPTH * heightAt(wave, at));
  }, [draw, wave, at]);
  return <canvas ref={canvas} className="dial-picture mirrored" width={960} height={540} />;
}

interface Player {
  video: RefObject<HTMLVideoElement | null>;
  /** Seconds into the minute. */
  at: number;
  playing: boolean;
  fast: boolean;
  toggle(): void;
  toggleFast(): void;
  seek(at: number): void;
}

/** Plays a take, or just runs the clock when there is no video. */
function usePlayer(which: number, take: Take | null, speed: number): Player {
  const video = useRef<HTMLVideoElement>(null);
  const [at, setAt] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [fast, setFast] = useState(false);
  const clock = useRef(0);
  const measured = useRef(false);

  // Each minute plays from its start, also when neither has a video and only `which` tells them apart.
  // Before it's drawn, or all marks would flash up. A take has no length written in it until it has been
  // played to the end once.
  useLayoutEffect(() => {
    clock.current = 0;
    measured.current = false;
    setAt(0);
    setPlaying(true);
    const element = video.current;
    if (!element) return;
    const rewind = () => {
      element.removeEventListener('seeked', rewind);
      element.currentTime = 0;
      measured.current = true;
      void element.play().catch(() => setPlaying(false));
    };
    const loaded = () => {
      element.addEventListener('seeked', rewind);
      element.currentTime = 1e6;
    };
    element.addEventListener('loadedmetadata', loaded, { once: true });
    return () => element.removeEventListener('loadedmetadata', loaded);
  }, [which, take]);

  useEffect(() => {
    const element = video.current;
    if (element) {
      element.playbackRate = fast ? 2 : 1;
      if (playing) void element.play().catch(() => {});
      else element.pause();
    }
    if (!playing) return;
    let last = performance.now();
    const timer = setInterval(() => {
      if (element && take && !measured.current) return;
      const now = performance.now();
      clock.current += ((now - last) / 1000) * (fast ? 2 : 1);
      last = now;
      const seconds = element && take ? (element.currentTime - take.lead) * speed : clock.current;
      setAt(Math.min(60, Math.max(0, seconds)));
      if (seconds >= 60 || element?.ended) {
        setAt(60);
        setPlaying(false);
      }
    }, 60);
    return () => clearInterval(timer);
  }, [playing, fast, take, speed]);

  const seek = useCallback(
    (to: number) => {
      clock.current = to;
      if (video.current && take) video.current.currentTime = Math.max(0, to / speed + take.lead);
      setAt(to);
    },
    [take, speed],
  );
  const toggle = useCallback(() => {
    if (!playing && at >= 60) seek(0);
    setPlaying(!playing);
  }, [playing, at, seek]);
  return { video, at, playing, fast, toggle, toggleFast: () => setFast(!fast), seek };
}
