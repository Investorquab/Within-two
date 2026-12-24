import { MINUTE } from '../src/camera.ts';
import { type Signal, SignalLog } from '../src/signal.ts';
import crossroads from './crossroads.json' with { type: 'json' };
import glassbreath from './glassbreath.json' with { type: 'json' };

/** When a message came in, in milliseconds, and what it said. The other times are microseconds. */
type Message = [
  arrived: number,
  trace: [timestamp: number, value: number][],
  rate: [timestamp: number, value: number, confidence: number][],
];

export interface Recording {
  /** The entry it was recorded for. */
  name: string;
  source: string;
  signal: Signal;
  /** How many whole seconds a minute can begin at, with the app's wait after it still inside. */
  starts: number;
}

/** The app keeps measuring for this long after a minute, to see the last breath go down again. */
const AFTER = 3;

/**
 * Two people's real SmartSpectra sessions. They published them so that their own apps can be tried without
 * a camera (MIT, see LICENSE.txt). Kept from them are the chest movement, the breathing rate and the moment
 * each message came in. They go through the same log here as messages from a live camera do.
 */
export const recordings = (): Recording[] => [
  read('Glassbreath', 'https://github.com/Sarcastic-Soul/glassbreath', glassbreath as unknown as Message[]),
  read(
    'CrossRoads',
    'https://github.com/PawanBhandari03/smartspectra-challenge',
    crossroads as unknown as Message[],
  ),
];

function read(name: string, source: string, messages: Message[]): Recording {
  const signal = new SignalLog();
  for (const [arrived, trace, rate] of messages) {
    signal.add(
      {
        upperTrace: trace.map(([timestamp, value]) => ({ timestamp, value })),
        rate: rate.map(([timestamp, value, confidence]) => ({ timestamp, value, confidence })),
      },
      arrived / 1000,
    );
  }
  const long = (signal.trace.at(-1)?.[0] ?? 0) - (signal.trace[0]?.[0] ?? 0);
  return { name, source, signal, starts: Math.floor(long - MINUTE - AFTER) + 1 };
}
