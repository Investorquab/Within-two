import { chestAt, loadPerson } from '@within-two/ui';
import { useEffect, useRef } from 'react';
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
  useEffect(() => {
    let frame = 0;
    let gone = false;
    void loadPerson(clip.jumper).then((draw) => {
      if (gone) return;
      const began = performance.now();
      const step = () => {
        const idle = still ? 0 : ((performance.now() - began) / 1000) % clip.seconds;
        if (canvas.current) draw(canvas.current, clip.depth * chestAt(clip.tops, now.current ?? idle));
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
