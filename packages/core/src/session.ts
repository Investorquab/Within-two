import { MINUTE } from './camera.ts';

/** Two minutes on someone else, or one minute on yourself. */
export type Kind = 'someone' | 'yourself';

export type Step =
  'agree' | 'declined' | 'check' | 'minute' | 'count' | 'tell' | 'result' | 'replay' | 'finish' | 'stopped';

export interface Minute {
  /** When it began, in seconds. */
  start: number;
  /** The number typed in. Null: lost count. Undefined: not asked yet. */
  yours?: number | null;
}

export interface Session {
  kind: Kind;
  step: Step;
  minutes: Minute[];
  /**
   * They left the picture, so a minute was thrown away. It stays true through the one that replaces it:
   * what the screen says about it mustn't go away when that begins.
   */
  left: boolean;
  /** Why it stopped: someone pressed Stop, or nobody touched anything for a while. */
  stoppedBy: 'person' | 'waiting' | null;
}

export type Action =
  | { do: 'agree' | 'decline' | 'time up' | 'left' | 'lost count' | 'replay' | 'back' | 'finish' }
  | { do: 'start'; at: number }
  | { do: 'type'; number: number }
  | { do: 'stop'; by: 'person' | 'waiting' };

export const begin = (kind: Kind): Session => ({
  kind,
  step: 'agree',
  minutes: [],
  left: false,
  stoppedBy: null,
});

export const minutesIn = (kind: Kind): number => (kind === 'someone' ? 2 : 1);

/** Steps where the camera is on, or a recording or a count is still held. */
export const isOpen = (step: Step): boolean => !['declined', 'finish', 'stopped'].includes(step);

export const isWholeCount = (n: unknown): n is number =>
  Number.isInteger(n) && (n as number) >= 1 && (n as number) <= 60;

/** The whole order of a session. Anything that doesn't belong to the current step changes nothing. */
export function next(session: Session, action: Action): Session {
  const { step, kind, minutes } = session;
  const to = (more: Partial<Session>): Session => ({ ...session, left: false, ...more });

  if (action.do === 'stop')
    return isOpen(step) ? to({ step: 'stopped', minutes: [], stoppedBy: action.by }) : session;

  switch (step) {
    case 'agree':
      if (action.do === 'agree') return to({ step: 'check' });
      if (action.do === 'decline') return to({ step: 'declined' });
      break;
    case 'check':
    case 'tell':
      if (action.do === 'start') {
        return to({ step: 'minute', minutes: [...minutes, { start: action.at }], left: session.left });
      }
      break;
    case 'minute':
      if (action.do === 'time up') return to({ step: 'count' });
      if (action.do === 'left') {
        const kept = minutes.slice(0, -1);
        return to({ step: kept.length ? 'tell' : 'check', minutes: kept, left: true });
      }
      break;
    case 'count': {
      if (action.do !== 'type' && action.do !== 'lost count') break;
      if (action.do === 'type' && !isWholeCount(action.number)) break;
      const yours = action.do === 'type' ? action.number : null;
      const answered = minutes.map((m, i) => (i === minutes.length - 1 ? { ...m, yours } : m));
      return to({ step: answered.length < minutesIn(kind) ? 'tell' : 'result', minutes: answered });
    }
    case 'result':
      if (action.do === 'replay') return to({ step: 'replay' });
      if (action.do === 'finish') return to({ step: 'finish' });
      break;
    case 'replay':
      if (action.do === 'back') return to({ step: 'result' });
      if (action.do === 'finish') return to({ step: 'finish' });
      break;
  }
  return session;
}

/** Seconds of the current minute gone, from 0 to 60. */
export const elapsed = (minute: Minute, now: number): number =>
  Math.min(MINUTE, Math.max(0, now - minute.start));
