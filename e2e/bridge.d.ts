import type { Bridge } from '../apps/desktop/src/main/shared.ts';

declare global {
  interface Window {
    withinTwo: Bridge;
  }
}
