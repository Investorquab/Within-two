// How far off is the camera's count when breathing is awkward? Tried on made-up minutes, where the right
// answer is known. The same command always gives the same numbers.
//
//   npm run fuzz -- 100            a hundred minutes of every kind
//   npm run fuzz -- 100 held fast  only these kinds
import { cameraCount } from '../packages/core/src/index.ts';
import { awkward, dice, KINDS } from '../packages/core/test/awkward.ts';

const [minutes = '100', ...wanted] = process.argv.slice(2);
const kinds = KINDS.filter((kind) => !wanted.length || wanted.includes(kind));
const line = (...cells: (string | number)[]) =>
  console.log(cells.map((cell, i) => String(cell)[i ? 'padStart' : 'padEnd'](i ? 9 : 11)).join(''));

line('breathing', 'minutes', 'graded', 'right', '1 off', '2 off', '3 off', 'more');
const all = [0, 0, 0, 0, 0];
for (const kind of kinds) {
  const chance = dice(KINDS.indexOf(kind));
  const off = [0, 0, 0, 0, 0];
  for (let i = 0; i < Number(minutes); i++) {
    const { signal, start, breaths } = awkward(kind, chance);
    const seen = cameraCount(signal, start);
    if (seen.unclear) continue;
    const by = Math.min(4, Math.abs(seen.breaths.length - breaths));
    off[by] = (off[by] ?? 0) + 1;
  }
  off.forEach((n, by) => {
    all[by] = (all[by] ?? 0) + n;
  });
  line(kind, minutes, sum(off), ...off);
}
line('all', Number(minutes) * kinds.length, sum(all), ...all);

function sum(numbers: number[]): number {
  return numbers.reduce((a, b) => a + b, 0);
}
