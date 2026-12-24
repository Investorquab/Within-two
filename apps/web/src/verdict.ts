import { inWords } from '@within-two/core';

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** "Two right in a row. " One on its own needs no words. */
export const inARow = (right: number): string =>
  right > 1 ? `${capital(inWords(right))} right in a row. ` : '';

interface Verdict {
  /** Whether to go on to the next one, or to watch this one back first. */
  good: boolean;
  title: string;
  text: string;
}

/**
 * What to say about a count. A short clip needs the exact number: one breath missed every 20 seconds
 * is three after a minute. The full minute gets the exam's rule.
 */
export function verdict(yours: number, breaths: number, seconds: number): Verdict {
  const apart = yours - breaths;
  const far = Math.abs(apart);
  if (seconds >= 60) {
    return {
      good: far <= 2,
      title: !far ? 'Exactly right' : far <= 2 ? 'Within two' : 'Outside two',
      text: `You counted ${yours} and there were ${breaths}. The exam allows two either way.`,
    };
  }
  if (!apart) {
    return {
      good: true,
      title: 'Exactly right',
      text: `There were ${inWords(breaths)}. The exam asks you to hold on for a full minute.`,
    };
  }
  const title = apart < 0 ? `You missed ${inWords(far)}` : `${capital(inWords(far))} too many`;
  const over = Math.round((far * 60) / seconds);
  return {
    good: false,
    title,
    text: `You counted ${yours} and there were ${breaths}. ${capital(inWords(far))} out every ${seconds} seconds is ${inWords(over)} out after a minute, and the exam allows two.`,
  };
}
