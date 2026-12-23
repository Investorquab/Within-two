import { expect, it } from 'vitest';
import { wholeNumber } from '../src/CountBox.tsx';

it.each([
  ['16', 16],
  [' 7 ', 7],
  ['2.5', null],
  ['-3', null],
  ['1e1', null],
  ['about 12', null],
  ['', null],
])('reads "%s" as %s', (text, number) => {
  expect(wholeNumber(text)).toBe(number);
});
