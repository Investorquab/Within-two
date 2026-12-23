import type { CameraCount } from './camera.ts';
import { isWholeCount, type Kind, type Session } from './session.ts';

/** What stays on the computer after "Keep": the day and the numbers. Nothing says who it was. */
export interface Kept {
  day: string;
  kind: Kind;
  minutes: { yours: number | null; camera: number | null }[];
}

export function toKeep(session: Session, camera: CameraCount[], day: string): Kept {
  return {
    day,
    kind: session.kind,
    minutes: session.minutes.map((m, i) => {
      const seen = camera[i];
      return { yours: m.yours ?? null, camera: seen && !seen.unclear ? seen.breaths.length : null };
    }),
  };
}

const isNumberOrNull = (n: unknown): boolean => n === null || isWholeCount(n);

/** Checks a record from a file or another process, and drops anything that doesn't belong in it. */
export function readKept(value: unknown): Kept | null {
  if (typeof value !== 'object' || value === null) return null;
  const { day, kind, minutes } = value as Record<string, unknown>;
  if (typeof day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return null;
  if (kind !== 'someone' && kind !== 'yourself') return null;
  if (!Array.isArray(minutes) || minutes.length < 1 || minutes.length > 2) return null;
  if (!minutes.every((m) => m && isNumberOrNull(m.yours) && isNumberOrNull(m.camera))) return null;
  return { day, kind, minutes: minutes.map((m) => ({ yours: m.yours, camera: m.camera })) };
}
