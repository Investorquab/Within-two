import { expect, it } from 'vitest';
import { cameraCount } from '../src/index.ts';
import { awkward, dice, KINDS } from './awkward.ts';

// A small helping of what "npm run fuzz" does with thousands.
it.each(KINDS)('is close to the truth or gives no answer when breathing is %s', (kind) => {
  const chance = dice(KINDS.indexOf(kind));
  let answered = 0;
  for (let i = 0; i < 15; i++) {
    const { signal, start, breaths } = awkward(kind, chance);
    const seen = cameraCount(signal, start);
    if (seen.unclear) continue;
    answered++;
    expect(Math.abs(seen.breaths.length - breaths), `minute ${i}`).toBeLessThanOrEqual(2);
  }
  expect(answered).toBeGreaterThan(2);
});
