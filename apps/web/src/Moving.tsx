import { chestAt, loadPerson } from '@within-two/ui';
import { type RefObject, useEffect, useRef } from 'react';
import type { Clip } from './clips.ts';

interface Props {
  clip: Clip;
  /** The second to show. Null: just breathe, before the clock starts. */
  at: number | null;
  still: boolean;
  hidden: boolean;
}

/** A drawing that breathes at the times it's given. */
export function Drawing({ clip, at, still, hidden }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const now = useRef(at);
  now.current = at;
  const { depth = 1, jumper } = clip.drawn ?? {};
  useEffect(() => {
    let frame = 0;
    let gone = false;
    void loadPerson(jumper).then((draw) => {
      if (gone) return;
      const began = performance.now();
      const step = () => {
        const idle = still ? 0 : ((performance.now() - began) / 1000) % clip.seconds;
        if (canvas.current) draw(canvas.current, depth * chestAt(clip.tops, now.current ?? idle));
        frame = requestAnimationFrame(step);
      };
      step();
    });
    return () => {
      gone = true;
      cancelAnimationFrame(frame);
    };
  }, [clip, depth, jumper, still]);
  return <canvas ref={canvas} className="dial-picture" width={960} height={540} hidden={hidden} />;
}

interface FilmProps {
  film: NonNullable<Clip['film']>;
  video: RefObject<HTMLVideoElement | null>;
  /** The number of this run through the film. Before the first one it goes round and round. */
  run: number;
  still: boolean;
  hidden: boolean;
  onBroken: () => void;
}

/** A filmed person. The film keeps its own time, so a slow connection can't eat into the count. */
export function Film({ film, video, run, still, hidden, onBroken }: FilmProps) {
  useEffect(() => {
    const element = video.current;
    if (!element) return;
    // It may have failed before this ran.
    if (element.error) return onBroken();
    element.loop = !run;
    if (!run && still) return;
    element.currentTime = 0;
    // The browser may refuse to start one by itself. After a press on the button it doesn't.
    void element.play().catch(() => {});
  }, [video, run, still, onBroken]);
  return (
    <video
      ref={video}
      className="dial-picture"
      src={film.video}
      poster={film.still}
      hidden={hidden}
      onError={onBroken}
      muted
      playsInline
      preload="auto"
    />
  );
}
