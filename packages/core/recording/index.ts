import { type Signal, SignalLog } from '../src/signal.ts';
import messages from './glassbreath.json' with { type: 'json' };

/** When a message came in, in milliseconds, and what it said. The other times are microseconds. */
type Message = [
  arrived: number,
  trace: [timestamp: number, value: number][],
  rate: [timestamp: number, value: number, confidence: number][],
];

/**
 * 85 seconds of a real SmartSpectra session. The maker of Glassbreath recorded and published it, so that
 * their app can be tried without a camera: https://github.com/Sarcastic-Soul/glassbreath (MIT, see
 * LICENSE.txt). Kept from it are the chest movement, the breathing rate and the moment each message came
 * in. They go through the same log here as messages from a live camera do.
 */
export function recording(): Signal {
  const log = new SignalLog();
  for (const [arrived, trace, rate] of messages as unknown as Message[]) {
    log.add(
      {
        upperTrace: trace.map(([timestamp, value]) => ({ timestamp, value })),
        rate: rate.map(([timestamp, value, confidence]) => ({ timestamp, value, confidence })),
      },
      arrived / 1000,
    );
  }
  return log;
}

/** A minute, and the seconds the app waits after it, fit into the recording from this many first seconds. */
export const STARTS = 23;
