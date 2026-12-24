import { chestAt, loadPerson } from '@within-two/ui';
import { useEffect, useRef } from 'react';
import type { Clip } from './clips.ts';

interface Props {
  clip: Clip;
  /** The second at the top of each breath. */
  tops: number[];
  /** The second to show. Null: just breathe, before the clock starts. */
  at: number | null;
  still: boolean;
  hidden: boolean;
}

/** Below this many pixels across, a shallow breath would be too small to see, so it's drawn deeper. */
const SMALL = 300;

/** A drawing that breathes at the times it's given. */
export function Drawing({ clip, tops, at, still, hidden }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const now = useRef({ at, tops });
  now.current = { at, tops };
  useEffect(() => {
    let frame = 0;
    let gone = false;
    void loadPerson(clip.jumper).then((draw) => {
      if (gone) return;
      const began = performance.now();
      const small = (canvas.current?.clientWidth || SMALL) < SMALL;
      const depth = Math.min(1, clip.depth * (small ? 1.7 : 1));
      const step = () => {
        const { at, tops } = now.current;
        const idle = still ? 0 : ((performance.now() - began) / 1000) % clip.seconds;
        if (canvas.current) draw(canvas.current, depth * chestAt(tops, at ?? idle));
        frame = requestAnimationFrame(step);
      };
      step();
    });
    return () => {
      gone = true;
      cancelAnimationFrame(frame);
    };
  }, [clip, still]);
  return <canvas ref={canvas} className="dial-picture" width={960} height={540} hidden={hidden} />;
}
