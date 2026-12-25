import { type Jumper, loadPerson } from '@within-two/ui';
import { useEffect, useRef } from 'react';

interface Props {
  jumper?: Jumper;
  /** How far the chest has moved at a second. */
  chest: (at: number) => number;
  /** The second to show. Null: just breathe, before the clock starts. */
  at: number | null;
  /** How many seconds there are. */
  seconds: number;
  still: boolean;
  hidden: boolean;
}

/** Below this many pixels across, a shallow breath would be too small to see, so it's drawn deeper. */
const SMALL = 300;

/** A drawing that breathes. */
export function Drawing({ jumper, chest, at, seconds, still, hidden }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const now = useRef({ at, chest });
  now.current = { at, chest };
  useEffect(() => {
    let frame = 0;
    let gone = false;
    void loadPerson(jumper).then((draw) => {
      if (gone) return;
      const began = performance.now();
      const larger = (canvas.current?.clientWidth || SMALL) < SMALL ? 1.7 : 1;
      const step = () => {
        const { at, chest } = now.current;
        const idle = still ? 0 : ((performance.now() - began) / 1000) % seconds;
        if (canvas.current) draw(canvas.current, larger * chest(at ?? idle));
        frame = requestAnimationFrame(step);
      };
      step();
    });
    return () => {
      gone = true;
      cancelAnimationFrame(frame);
    };
  }, [jumper, seconds, still]);
  return <canvas ref={canvas} className="dial-picture" width={960} height={540} hidden={hidden} />;
}
