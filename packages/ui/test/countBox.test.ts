import { expect, it } from 'vitest';
import { stepped, wholeNumber } from '../src/CountBox.tsx';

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

it.each([
  ['', 1, '1'],
  ['7', 1, '8'],
  ['7', -1, '6'],
  ['1', -1, '1'],
  ['60', 1, '60'],
  ['2.5', 1, '3'],
  ['about 12', 1, '1'],
])('goes from "%s" by %i to %s', (text, by, to) => {
  expect(stepped(text, by)).toBe(to);
});
