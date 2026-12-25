import type { Unclear } from './camera.ts';
import { type Compared, changed, type Verdict } from './compare.ts';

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
export function ownHeadline({ verdict, apart }: Compared): string {
  if (apart === null) return verdict === 'lost count' ? VERDICT[verdict] : 'No answer this time';
  if (apart === 0) return 'The same as the camera';
  const far = Math.abs(apart);
  return `${capital(inWords(far))} ${far === 1 ? 'breath' : 'breaths'} ${apart < 0 ? 'fewer' : 'more'} than the camera`;
}

/** "You: four more" or "You: one fewer", under the camera's number. */
export function apartInWords(apart: number): string {
  if (apart === 0) return 'The same';
  return `You: ${inWords(Math.abs(apart))} ${apart < 0 ? 'fewer' : 'more'}`;
}

export const VERDICT: Record<Verdict, string> = {
  within: 'Within two',
  'only just': 'Only just within two',
  'too close': 'Too close to call',
  outside: 'Outside two',
  'lost count': 'You lost count',
  'no answer': 'No answer',
};

export const WHY_UNCLEAR: Record<Unclear, string> = {
  dropped: 'The signal dropped out during this minute.',
  unsure: "The camera wasn't sure enough. A light in front and a plain, light top usually help.",
  disagree: "The marks and Presage's own rate didn't agree, so neither is used.",
};
