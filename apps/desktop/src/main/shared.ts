import type { Kept } from '@within-two/core';

/** Pages the app may open in the browser. The screens ask by name and can't open anything else. */
export const PLACES = {
  'web page': 'https://withintwo.vercel.app/',
  'presage sign-up': 'https://physiology.presagetech.com/auth/register',
  'presage account': 'https://physiology.presagetech.com/',
  'presage terms': 'https://presagetech.com/legal/terms-of-service',
  'presage privacy': 'https://presagetech.com/legal/privacy-policy',
  issues: 'https://github.com/Investorquab/Within-two/issues',
  code: 'https://github.com/Investorquab/Within-two',
  'camera settings': 'ms-settings:privacy-webcam',
  'optional features': 'ms-settings:optionalfeatures',
} as const;

export type Place = keyof typeof PLACES;

/** The camera settings on a Mac. */
export const ON_A_MAC = 'x-apple.systempreferences:com.apple.preference.security?Privacy_Camera';

/** How a key was put away. "for now" means it couldn't be encrypted or written, so it's forgotten on closing. */
export type KeySaved = 'saved' | 'for now' | 'not a key';

/** What the screens know from the start. */
export interface About {
  version: string;
  platform: string;
  /** A drawn person and a signal that is played, for looking around without a camera or a key. */
  demo: boolean;
  /**
   * Only with the demo: how many times faster the clock runs, and what goes wrong. That is "unsure", "dark",
   * "leaves", or any trouble the app knows, like "key-refused".
   */
  speed: number;
  scene: string;
  /** Why the camera software couldn't be loaded, or null. */
  sdkProblem: string | null;
  /** The name of the camera picked in Settings, or null for the first one found. */
  camera: string | null;
}

/** Everything the screens can ask of the main process. Nothing here ever returns the key. */
export interface Bridge {
  getAbout(): Promise<About>;
  hasKey(): Promise<boolean>;
  saveKey(text: string): Promise<KeySaved>;
  forgetKey(): Promise<void>;
  kept(): Promise<Kept[]>;
  keep(entry: Kept): Promise<boolean>;
  forgetKept(): Promise<void>;
  pickCamera(name: string | null): Promise<void>;
  open(place: Place): Promise<void>;
  /** Stops the computer from dimming the screen while a session runs. */
  stayAwake(on: boolean): Promise<void>;
}
