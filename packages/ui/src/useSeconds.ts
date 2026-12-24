import { useEffect, useRef, useState } from 'react';

/**
 * Seconds since it began running, up to `length`, and then calls `onEnd` once. A new number in
 * `running` starts it again. `still` goes straight to the end, for people who asked for less motion.
 */
export function useSeconds(
  running: number | boolean,
  length: number,
  onEnd: () => void,
  { still = false } = {},
): number {
  const [at, setAt] = useState(0);
  const latest = useRef(onEnd);
  latest.current = onEnd;
  useEffect(() => {
    if (!running) return;
    const began = performance.now() - (still ? length * 1000 : 0);
    let frame = 0;
    const step = () => {
      const now = (performance.now() - began) / 1000;
      setAt(Math.min(length, now));
      if (now < length) frame = requestAnimationFrame(step);
      else latest.current();
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [running, length, still]);
  return at;
}

/** Whether this person asked their system for less motion. */
export const lessMotion = (): boolean => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
