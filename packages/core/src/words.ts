import type { Unclear } from './camera.ts';
import { changed, type Grade, type Verdict } from './grade.ts';

const NUMBERS = 'no one two three four five six seven eight nine ten eleven twelve'.split(' ');

/** "three" for 3. Digits above twelve. */
export const inWords = (n: number): string => NUMBERS[n] ?? String(n);

const capital = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/** The one line that says whether being told changed anything. */
export function headline(by: number | null): string {
  if (by === null) return 'No comparison this time';
  if (!changed(by)) return 'No clear change once they were told';
  return `${capital(inWords(Math.abs(by)))} ${by < 0 ? 'fewer' : 'more'} breaths once they were told`;
}

/** The one line after a minute on your own. */
export function ownHeadline({ apart }: Grade): string {
  if (apart === null) return 'No grade this time';
  if (apart === 0) return 'The same as the camera';
  const far = Math.abs(apart);
  return `${capital(inWords(far))} ${far === 1 ? 'breath' : 'breaths'} ${apart < 0 ? 'under' : 'over'} the camera`;
}

export const VERDICT: Record<Verdict, string> = {
  within: 'Within two',
  'only just': 'Only just within two',
  'too close': 'Too close to call',
  outside: 'Outside two',
  'no grade': 'No grade',
};

export const WHY_NO_GRADE: Record<Unclear | 'lost count', string> = {
  'lost count': "You lost count, so there's nothing to compare.",
  dropped: 'The signal dropped out during this minute.',
  unsure: "The camera wasn't sure enough. A light in front and a plain, light top usually help.",
  disagree: "The marks and Presage's own rate didn't agree, so neither is used.",
};
