import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { cameraCount, SignalLog } from '../src/index.ts';

// 85 seconds of a real SmartSpectra session. The maker of Glassbreath recorded and published it, so that
// their app can be tried without a camera: https://github.com/Sarcastic-Soul/glassbreath (MIT, see
// fixtures/glassbreath-LICENSE.txt). Kept from it are the chest movement, the breathing rate and the
// moment each message came in.
type Message = [
  arrived: number,
  trace: [timestamp: number, value: number][],
  rate: [timestamp: number, value: number, confidence: number][],
];
const FILE = new URL('./fixtures/glassbreath.json', import.meta.url);
const messages: Message[] = JSON.parse(fs.readFileSync(FILE, 'utf8'));

/** The middle of every wave, read off a drawing of the signal by eye. Seconds from its start. */
const BY_EYE = [
  2.3, 5.7, 9.4, 13.2, 17.1, 20, 23.5, 26.8, 30.9, 33.9, 37.2, 40.8, 43.9, 46.8, 49.8, 53.3, 57.8, 61.5, 64.7,
  68.2, 72.1, 74.4, 77.9, 80.9, 85,
];

describe('a real recording', () => {
  const log = new SignalLog();
  for (const [arrived, trace, rate] of messages) {
    log.add(
      {
        upperTrace: trace.map(([timestamp, value]) => ({ timestamp, value })),
        rate: rate.map(([timestamp, value, confidence]) => ({ timestamp, value, confidence })),
      },
      arrived / 1000,
    );
  }
  const start = log.trace[0]?.[0] as number;
  // A minute and the seconds the app waits after it fit into the recording this many times.
  const minutes = Array.from({ length: 23 }, (_, second) => ({
    second,
    ...cameraCount(log, start + second),
  }));
  const graded = minutes.filter(({ unclear }) => !unclear);

  it('is graded where Presage was sure of its signal, and refused where it was not', () => {
    expect(graded).toHaveLength(18);
    expect(minutes.filter(({ unclear }) => unclear === 'unsure')).toHaveLength(5);
  });

  it('gets a count that is at most one away from counting the waves by eye', () => {
    for (const { second, breaths } of graded) {
      const seen = BY_EYE.filter((at) => at >= second && at < second + 60).length;
      expect(Math.abs(breaths.length - seen), `from second ${second}`).toBeLessThanOrEqual(1);
    }
  });
});
