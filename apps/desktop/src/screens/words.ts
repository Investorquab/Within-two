import type { Place } from '../main/shared.ts';
import type { Framing, Trouble } from './source.ts';

/**
 * Said while the person on camera is reading along. Nothing here may mention breathing: before the
 * second minute, that would give the first one away.
 */
export const ADVICE: Record<Exclude<Framing, 'ok'>, string> = {
  'no face': 'No face in the picture. Sit facing the camera.',
  'two faces': 'There are two faces in the picture. Only the person in the chair should be in it.',
  'off centre': 'Move to the middle of the picture.',
  'too close': 'Move back a little.',
  'too far': 'Move a little closer.',
  'too high': 'Sit a little lower, or tilt the camera up.',
  'too low': 'Sit up a little, or tilt the camera down.',
  'turned away': 'Turn to face the camera.',
  'too dark': "It's too dark. Put a light in front of you.",
  'too bright': "It's too bright. Turn away from the window or lamp.",
  'no chest': 'Your chest has to be in the picture. Move back, or tilt the camera down.',
  settling: 'The camera is settling. Keep still.',
  slow: 'The camera is running slowly. Close other apps and add light.',
  moving: 'Sit still, and no talking.',
};

/** What a demo plays, instead of a camera. */
export type Demo = 'made up' | 'recorded';

/** Said at the top of the window for as long as it plays. */
export const DEMO: Record<Demo, string> = {
  'made up': 'A drawing and a made-up signal.',
  recorded: 'A drawing and a real, recorded SmartSpectra signal.',
};

export interface Help {
  title: string;
  text: string;
  /** A page or a Windows setting that helps. */
  open?: { place: Place; label: string };
  /** The fix is a different key. */
  key?: boolean;
}

export const HELP: Record<Trouble, Help> = {
  'no camera': { title: 'No camera found', text: 'Plug in a webcam, then try again.' },
  'camera busy': {
    title: 'The camera is in use',
    text: 'Another app is using it. Close that app, then try again.',
  },
  'camera blocked': {
    title: 'The camera is blocked',
    text: 'Turn on camera access, including for desktop apps, in your computer’s privacy settings. Then try again.',
    open: { place: 'camera settings', label: 'Open camera settings' },
  },
  'too slow': {
    title: 'The camera is too slow',
    text: 'Close other apps and add light, then try again. The picture will be smaller, which is less work for the computer.',
  },
  'key refused': {
    title: "Presage didn't accept the key",
    text: 'Copy it again from your Presage account, or make a new one there.',
    key: true,
  },
  'no credit': {
    title: 'No Presage credits left',
    text: 'Your Presage account has run out. You can see your plan there.',
    open: { place: 'presage account', label: 'Open Presage' },
  },
  offline: {
    title: "Can't reach Presage",
    text: 'The camera software needs the internet. Check the connection, then try again.',
  },
  stuck: { title: 'The camera software stopped', text: 'Try again. If it keeps happening, restart the app.' },
};
