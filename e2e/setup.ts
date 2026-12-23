import { createRequire } from 'node:module';

/** Electron fetches its own program the first time it's needed. Once here, or every worker tries at once. */
export default function setup() {
  if (!process.env.WITHIN_TWO_APP) createRequire(import.meta.url)('electron');
}
